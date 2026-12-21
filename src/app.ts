import { randomUUID } from "node:crypto";
import express from "express";
import type { Express, RequestHandler } from "express";
import compression from "compression";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import apiRouter from "./routes/index.js";
import errorHandler from "./middlewares/errorHandler.js";
import { responseHelper } from "./middlewares/responseHelper.js";
import logger from "./utils/logger.js";
import { MESSAGES } from "./constants/message.constants.js";
import { swaggerSpec } from "./config/swagger.js";
import { getConfig, LOCAL_ENVS } from "./config/env.config.js";

const config = getConfig();
const app: Express = express();

if (config.corsOrigins === true && !LOCAL_ENVS.has(config.env?.trim().toLowerCase() ?? "")) {
  logger.warn("CORS_ORIGINS is not set: allowing requests from any origin");
}

// Client IPs (rate limiting, logs) come from X-Forwarded-For only for the configured proxy hops.
app.set("trust proxy", config.trustProxy);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: config.corsOrigins === true ? true : [...config.corsOrigins] }));
app.use(compression());
app.use(express.json({ limit: config.jsonBodyLimit }));
app.use(
  pinoHttp({
    logger,
    genReqId: () => randomUUID(),
    serializers: {
      req: (req: { id: unknown; method: string; url: string }) => ({
        reqId: req.id,
        method: req.method,
        url: req.url,
      }),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    },
    customSuccessMessage: (req, res) => `${req.method} ${req.url} ${res.statusCode}`,
  }),
);
app.use(responseHelper);
app.use(
  rateLimit({
    windowMs: config.rateLimit.windowMs,
    limit: config.rateLimit.max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => res.sendResponse(MESSAGES.tooManyRequests),
  }),
);

if (config.authDevBypass) {
  logger.warn(
    "AUTH_DEV_BYPASS is on: requests without a token may authenticate with an X-Dev-User-Email header.",
  );
}

/** Raw OpenAPI document, for client generation and API tooling. */
app.get("/api-docs.json", (_req, res) => {
  res.json(swaggerSpec);
});

// Azure AD sign-in opens a popup that hands the code back through window.opener. Helmet's default
// Cross-Origin-Opener-Policy (same-origin) cuts that link once the popup visits login.microsoftonline.com.
const allowSignInPopup: RequestHandler = (_req, res, next) => {
  res.setHeader("Cross-Origin-Opener-Policy", "unsafe-none");
  next();
};

const { swaggerOAuth } = config;
app.use(
  "/api-docs",
  allowSignInPopup,
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customSiteTitle: "Cargill FRP API Docs",
    swaggerOptions: {
      persistAuthorization: true,
      ...(swaggerOAuth && {
        // Public client: PKCE, no secret. Redirect: <API>/api-docs/oauth2-redirect.html
        oauth: {
          clientId: swaggerOAuth.clientId,
          scopes: [swaggerOAuth.scope],
          usePkceWithAuthorizationCodeGrant: true,
        },
      }),
    },
  }),
);

app.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Pragma", "no-cache");
  next();
});
app.use("", apiRouter);

// 404 — catch all unmatched routes, return JSON (not Express default HTML)
app.use((_req, res) => {
  res.status(MESSAGES.notFound.statusCode).json({
    success: MESSAGES.notFound.statusFlag,
    message: MESSAGES.notFound.messageText,
  });
});

app.use(errorHandler);

export default app;
