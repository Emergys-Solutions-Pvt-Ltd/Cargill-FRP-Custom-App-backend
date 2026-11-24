import { randomUUID } from "node:crypto";
import express from "express";
import type { Express } from "express";
import cors from "cors";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import apiRouter from "./routes/index.js";
import errorHandler from "./middlewares/errorHandler.js";
import { responseHelper } from "./middlewares/responseHelper.js";
import logger from "./utils/logger.js";
import { MESSAGES } from "./constants/message.constants.js";
import { swaggerSpec } from "./config/swagger.js";
import { getConfig } from "./config/env.config.js";

const app: Express = express();

app.use(express.json());
// app.use(cors({ origin: [...getConfig().corsOrigins] }));
app.use(cors());
app.use(helmet({ contentSecurityPolicy: false }));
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
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customSiteTitle: "Cargil API Docs",
    swaggerOptions: { persistAuthorization: true },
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
