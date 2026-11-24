import type { AuthUser } from "./auth.js";
import type { MessageConfig } from "./common.js";

declare global {
  namespace Express {
    interface Request {
      /** Set by `authenticateJwt` after successful token verification. */
      user?: AuthUser;
    }

    interface Response {
      /** Added by `responseHelper` middleware — sends the standard JSON envelope. */
      sendResponse: (messageConfig: MessageConfig, data?: unknown) => Response;
    }
  }
}

export {};
