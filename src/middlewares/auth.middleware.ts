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
 * Verifies the Azure AD Bearer token (RS256, v1.0 issuer) and attaches the decoded
 * payload to `req.user`, with `req.user.email` copied from the `unique_name` claim.
 */
export const authenticateJwt = asyncWrapper(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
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

  req.user = { ...decoded, email } satisfies AuthUser;
  return next();
});
