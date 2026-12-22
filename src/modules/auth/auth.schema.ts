import Joi from "joi";
import { APP_LANGUAGES } from "./auth.types.js";
import type { UpdateLanguageBody } from "./auth.types.js";

/** POST /auth/update-language. Case-insensitive; stored lowercase to satisfy the CHECK. */
export const updateLanguageSchema = Joi.object<UpdateLanguageBody>({
  language: Joi.string()
    .trim()
    .lowercase()
    .valid(...APP_LANGUAGES)
    .required(),
});
