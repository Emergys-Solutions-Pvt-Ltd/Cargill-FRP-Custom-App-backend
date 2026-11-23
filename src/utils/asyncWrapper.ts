import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import type { ParsedQs } from "qs";

/**
 * Wraps an async controller/middleware and forwards any rejected promise to
 * Express's `next(err)` — no try/catch boilerplate in controllers.
 *
 * The generics mirror Express's `RequestHandler`, so a typed body flows through:
 *
 * @example
 * export const getTicket = asyncWrapper<ParamsDictionary, unknown, { ticketId: string }>(
 *   async (req, res) => {
 *     const data = await ticketService.findById(req.body.ticketId);
 *     return res.sendResponse(MESSAGES.success, data);
 *   },
 * );
 */
export const asyncWrapper =
  <P = ParamsDictionary, ResBody = unknown, ReqBody = unknown, ReqQuery = ParsedQs>(
    fn: (
      req: Request<P, ResBody, ReqBody, ReqQuery>,
      res: Response<ResBody>,
      next: NextFunction,
    ) => Promise<unknown> | unknown,
  ): RequestHandler<P, ResBody, ReqBody, ReqQuery> =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export default asyncWrapper;
