import type { RequestHandler } from "express";
import type { MessageConfig } from "../types/common.js";

export interface ApiResponseBody<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
}

/** Attaches `res.sendResponse(messageConfig, data?)` — the standard JSON envelope. */
export const responseHelper: RequestHandler = (_req, res, next) => {
  res.sendResponse = (messageConfig: MessageConfig, data: unknown = null) => {
    const responseBody: ApiResponseBody = {
      success: messageConfig.statusFlag,
      message: messageConfig.messageText,
    };

    if (data !== null) {
      responseBody.data = data;
    }

    return res.status(messageConfig.statusCode).json(responseBody);
  };
  next();
};
