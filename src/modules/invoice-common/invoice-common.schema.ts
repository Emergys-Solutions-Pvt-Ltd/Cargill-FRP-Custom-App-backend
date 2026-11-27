import Joi from "joi";
import type { CustomHelpers, ObjectSchema } from "joi";
import { filterRequestKeys } from "./invoice-common.app.js";
import type {
  CcppPageBody,
  FilterOptionsBody,
  InvoiceApp,
  InvoiceIdBody,
  InvoiceListBody,
} from "./invoice-common.types.js";

/** Salesforce record id: 15 or 18 alphanumeric characters. */
export const recordId = () => Joi.string().trim().alphanum().min(15).max(18);

export const invoiceIdSchema = Joi.object<InvoiceIdBody>({
  id: recordId().required(),
});

/** CCPP page request. The Figma CCPP tab shows 8 rows per page by default. */
export const ccppPageSchema = (defaultPageSize = 8) =>
  Joi.object<CcppPageBody>({
    id: recordId().required(),
    page: Joi.number().integer().min(1).default(1),
    pageSize: Joi.number().integer().min(1).max(100).default(defaultPageSize),
  });

/** True if `value` is a real calendar date in `YYYY-MM-DD` form (so not 2026-02-30). */
const isCalendarDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

/**
 * A `YYYY-MM-DD` date kept as a string. (`Joi.string().isoDate()` would rewrite it to a midnight-UTC
 * timestamp, and `<= to` would then drop the last day.) One rule, so a bad value gets one error.
 */
export const dateOnly = () =>
  Joi.string()
    .trim()
    .custom((value: string, helpers: CustomHelpers) =>
      isCalendarDate(value) ? value : helpers.error("date.format"),
    )
    .messages({ "date.format": "{{#label}} must be a valid date in YYYY-MM-DD format" });

/**
 * `<key>To`, which must not be before `<key>From` when both are sent. The error is reported on
 * the `To` field so the frontend can show it next to the input.
 */
const dateRangeEnd = (fromKey: string, toKey: string) =>
  dateOnly().custom((value: string, helpers: CustomHelpers) => {
    const parent = helpers.state.ancestors[0] as Record<string, unknown> | undefined;
    const from = parent?.[fromKey];
    return typeof from === "string" && from.trim() > value
      ? helpers.message({ custom: `${toKey} must be on or after ${fromKey}` })
      : value;
  });

const filterKeysSchema = (app: InvoiceApp): Record<string, Joi.Schema> => {
  const keys: Record<string, Joi.Schema> = {};
  for (const filter of app.filters) {
    if (filter.mode === "multi") {
      keys[filter.key] = Joi.array().items(Joi.string().trim().max(255)).single().max(100);
    } else {
      const [fromKey, toKey] = filterRequestKeys(filter) as [string, string];
      keys[fromKey] = dateOnly();
      keys[toKey] = dateRangeEnd(fromKey, toKey);
    }
  }
  return keys;
};

const globalSearch = () => Joi.string().trim().max(200).allow("");

/**
 * Landing list body for one app: page, pageSize, globalSearch, sort and the app's filters.
 * Unknown keys are rejected (not stripped), so a misspelled filter is a 422 instead of being
 * silently ignored and returning unfiltered rows.
 */
export const invoiceListSchema = (app: InvoiceApp): ObjectSchema<InvoiceListBody> =>
  Joi.object<InvoiceListBody>({
    page: Joi.number().integer().min(1).default(1),
    pageSize: Joi.number().integer().min(1).max(100).default(10),
    globalSearch: globalSearch(),
    sort: Joi.array()
      .items(
        Joi.object({
          col: Joi.string()
            .valid(...app.sortColumns.keys())
            .required(),
          dir: Joi.string().lowercase().valid("asc", "desc").required(),
        }),
      )
      .max(5)
      .default([]),
    ...filterKeysSchema(app),
  }).prefs({ stripUnknown: false });

/** Filter-options body: which dropdown (`filterKey`) plus the currently applied search and filters. */
export const filterOptionsSchema = (app: InvoiceApp): ObjectSchema<FilterOptionsBody> =>
  Joi.object<FilterOptionsBody>({
    filterKey: Joi.string()
      .valid(...app.multiFilterKeys)
      .required(),
    globalSearch: globalSearch(),
    ...filterKeysSchema(app),
  }).prefs({ stripUnknown: false });

export interface InvoiceSchemas {
  list: ObjectSchema<InvoiceListBody>;
  filterOptions: ObjectSchema<FilterOptionsBody>;
  invoiceId: ObjectSchema<InvoiceIdBody>;
  ccpp: ObjectSchema<CcppPageBody>;
}

/** Every request schema of one app. */
export const createInvoiceSchemas = (app: InvoiceApp): InvoiceSchemas => ({
  list: invoiceListSchema(app),
  filterOptions: filterOptionsSchema(app),
  invoiceId: invoiceIdSchema,
  ccpp: ccppPageSchema(app.ccppPageSize),
});
