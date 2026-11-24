// Must be the first import — loads .env before any other module reads process.env.
import "./config/load-env.js";

import type { Server } from "node:http";
import { loadConfig } from "./config/secrets.js";
import logger from "./utils/logger.js";

/** Max time to wait for in-flight requests and the DB pool before forcing exit. */
const SHUTDOWN_TIMEOUT_MS = 10_000;

let server: Server | undefined;
let closePool: (() => Promise<void>) | undefined;
let shuttingDown = false;

/**
 * Stops accepting new connections, lets in-flight requests finish, closes the DB pool,
 * then exits with `exitCode`. Forces exit after SHUTDOWN_TIMEOUT_MS.
 * Safe to call more than once — only the first call takes effect.
 */
const shutdown = (reason: string, exitCode: number): void => {
  if (shuttingDown) return;
  shuttingDown = true;

  logger.info({ reason, exitCode }, "Shutting down gracefully...");

  const forceExit = setTimeout(() => {
    logger.error("Graceful shutdown timed out — forcing exit");
    process.exit(exitCode || 1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  const finish = (): void => {
    (closePool?.() ?? Promise.resolve())
      .catch((err: unknown) => logger.error({ err }, "Error closing DB pool"))
      .finally(() => {
        logger.info("Shutdown complete");
        process.exit(exitCode);
      });
  };

  if (!server) {
    finish();
    return;
  }

  server.close(finish);
  // Drop idle keep-alive sockets so close() isn't held open by inactive clients.
  server.closeIdleConnections();
};

const startServer = async (): Promise<void> => {
  // Secrets must be in process.env before app/db/config modules are evaluated,
  // so those are imported dynamically after loadConfig().
  await loadConfig();
  const { default: app } = await import("./app.js");
  const db = await import("./config/db.js");
  const { getConfig } = await import("./config/env.config.js");
  closePool = db.closePool;

  const { port } = getConfig();

  // DB Connection
  await db.checkConnection();

  server = app.listen(port, () => {
    logger.info(`Server running on port ${port}`);
  });
};

// Normal stop (Docker/ECS/Ctrl+C) → exit code 0.
process.once("SIGTERM", () => shutdown("SIGTERM", 0));
process.once("SIGINT", () => shutdown("SIGINT", 0));

// Unexpected failure outside a request → app state is unknown, so restart cleanly:
// log, drain, then exit with code 1 so the orchestrator starts a fresh process.
process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "Unhandled promise rejection");
  shutdown("unhandledRejection", 1);
});
process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Uncaught exception");
  shutdown("uncaughtException", 1);
});

startServer().catch((err: unknown) => {
  logger.fatal({ err }, "Failed to start server");
  shutdown("startupFailure", 1);
});
