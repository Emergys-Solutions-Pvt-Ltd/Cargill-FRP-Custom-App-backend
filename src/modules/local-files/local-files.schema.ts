import Joi from "joi";
import type { Disposition } from "../../utils/storage/index.js";

/** Query string of a signed local file link (built by utils/storage/local.storage.ts). */
export interface LocalFileQuery {
  key: string;
  name: string;
  disposition: Disposition;
  expires: number;
  sig: string;
}

/** GET /local-files — every part of the link is required; the signature covers all of them. */
export const localFileQuerySchema = Joi.object<LocalFileQuery>({
  key: Joi.string().max(1024).required(),
  name: Joi.string().max(255).required(),
  disposition: Joi.string().valid("inline", "attachment").required(),
  expires: Joi.number().integer().positive().required(),
  sig: Joi.string()
    .pattern(/^[A-Za-z0-9_-]+$/)
    .max(128)
    .required(),
});
