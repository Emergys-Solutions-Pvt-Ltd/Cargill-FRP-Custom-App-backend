import { randomUUID } from "node:crypto";
import express from "express";
import type { Express, RequestHandler } from "express";
import compression from "compression";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { pinoHttp } from "pino-http";
import apiRouter from "./routes/index.js";
import errorHandler from "./middlewares/errorHandler.js";
import { responseHelper } from "./middlewares/responseHelper.js";
import logger from "./utils/logger.js";
import { MESSAGES } from "./constants/message.constants.js";
import { swaggerSpec } from "./config/swagger.js";
import { swaggerUiHandlers } from "./config/swagger-ui.js";
import { DEFAULT_CORS_ORIGINS, getConfig } from "./config/env.config.js";

const config = getConfig();
const app: Express = express();

if (config.corsOrigins === DEFAULT_CORS_ORIGINS) {
  logger.warn(
    { origins: DEFAULT_CORS_ORIGINS },
    "CORS_ORIGINS is not set: only allowing the default frontends",
  );
}

// Client IPs (rate limiting, logs) come from X-Forwarded-For only for the configured proxy hops.
app.set("trust proxy", config.trustProxy);

// The API returns JSON, so its pages may load nothing and be framed by nobody. Swagger UI and local
// file links, which do render in a browser, set their own policy.
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    xFrameOptions: { action: "deny" },
  }),
);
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

app.use("/api-docs", allowSignInPopup, ...swaggerUiHandlers(config.swaggerOAuth));

app.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-cache, no-store");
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
