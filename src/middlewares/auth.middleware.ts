import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";
import type { GetPublicKeyOrSecret, JwtPayload, VerifyOptions } from "jsonwebtoken";
import jwksClient from "jwks-rsa";
import type { JwksClient } from "jwks-rsa";
import { getConfig } from "../config/env.config.js";
import { MESSAGES } from "../constants/message.constants.js";
import logger from "../utils/logger.js";
import asyncWrapper from "../utils/asyncWrapper.js";
import type { AuthUser } from "../types/auth.js";

let client: JwksClient | undefined;

/** Lazy-init: JWKS client is created on first request, after loadConfig() has run. */
const getClient = (): JwksClient => {
  if (!client) {
    const { tenantId } = getConfig();

    // Azure AD v2.0 JWKS endpoint
    client = jwksClient({
      jwksUri: `https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys`,
      cache: true,
      rateLimit: true,
      jwksRequestsPerMinute: 10, // Prevent abuse
    });
  }
  return client;
};

/** Fetches the signing key matching the token's `kid`. */
const getKey: GetPublicKeyOrSecret = (header, callback) => {
  if (!header.kid) {
    callback(new Error("No kid found in token header"));
    return;
  }
  getClient().getSigningKey(header.kid, (err, key) => {
    if (err || !key) {
      callback(err ?? new Error("Signing key not found"));
      return;
    }
    callback(null, key.getPublicKey());
  });
};

const verifyToken = (token: string, options: VerifyOptions): Promise<JwtPayload> =>
  new Promise((resolve, reject) => {
    jwt.verify(token, getKey, options, (err, decoded) => {
      if (err || !decoded || typeof decoded === "string") {
        reject(err ?? new Error("Invalid token payload"));
        return;
      }
      resolve(decoded);
    });
  });

/**
 * Identifies one access token, to refuse it after sign-out: a hash of its signed part
 * (`header.payload`). The signature is left out because its last character can be altered
 * without making the token invalid, which would give a signed-out token a new id.
 */
export const tokenIdOf = (token: string): string =>
  createHash("sha256")
    .update(token.slice(0, token.lastIndexOf(".")))
    .digest("hex");

/** Header read instead of a token while AUTH_DEV_BYPASS is on (local development only). */
export const DEV_USER_HEADER = "x-dev-user-email";

const EMAIL = /^[^\s@]+@[^\s@]+$/;

/** The dev-bypass email, or undefined when the bypass is off or the header is missing/invalid. */
const devBypassEmail = (header: string | string[] | undefined): string | undefined => {
  if (!getConfig().authDevBypass || typeof header !== "string") return undefined;
  const email = header.trim().toLowerCase();
  return email.length <= 320 && EMAIL.test(email) ? email : undefined;
};

/**
 * Verifies the Azure AD Bearer token (RS256, v1.0 issuer) and attaches the decoded
 * payload to `req.user`, with `req.user.email` copied from the `unique_name` claim.
 * It doesn't know about sign-out: `authorize` refuses revoked tokens, so every route needs both.
 *
 * With AUTH_DEV_BYPASS=true (NODE_ENV=development only, enforced by env.config), a request
 * without a Bearer token may name its user in `X-Dev-User-Email`. A token always wins, and
 * `authorize` still checks that the user exists in tbl_app_user.
 */
export const authenticateJwt = asyncWrapper(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    const devEmail = devBypassEmail(req.headers[DEV_USER_HEADER]);
    if (devEmail) {
      req.user = { email: devEmail } satisfies AuthUser;
      return next();
    }
    return res.sendResponse(MESSAGES.unauthorized);
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    logger.warn("TOKEN IS MISSING");
    return res.sendResponse(MESSAGES.unauthorized);
  }

  const { clientId, tenantId } = getConfig();

  const verifyOptions: VerifyOptions = {
    audience: `api://${clientId}`,
    issuer: [`https://sts.windows.net/${tenantId}/`],
    algorithms: ["RS256"],
  };

  let decoded: JwtPayload;
  try {
    decoded = await verifyToken(token, verifyOptions);
  } catch (err) {
    logger.warn({ err }, "MSAL JWT verification failed");
    return res.sendResponse(MESSAGES.unauthorized);
  }

  const email = typeof decoded.unique_name === "string" ? decoded.unique_name : undefined;
  if (!email) {
    logger.warn("authorize: no email on req.user — authenticateJwt may be missing");
    return res.sendResponse(MESSAGES.unauthorized);
  }

  req.user = { ...decoded, email, tokenId: tokenIdOf(token) } satisfies AuthUser;
  return next();
});
