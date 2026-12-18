import { filterRequestKeys } from "./invoice-common.app.js";
import { SEARCH_VECTOR } from "./invoice-common.sql.js";
import type { FieldDef, FieldType, InvoiceApp } from "./invoice-common.types.js";

/**
 * OpenAPI component schemas generated from an app definition, so the documented request and
 * response shapes always match what the code accepts and returns. Route files `$ref` them as
 * `#/components/schemas/<Prefix>InvoiceListRow`, `<Prefix>InvoiceDetails`, `<Prefix>CcppRow`,
 * `<Prefix>GetInvoicesRequest` and `<Prefix>FilterOptionsRequest`.
 */

type JsonSchema = Record<string, unknown>;

const SCHEMA_OF_TYPE: Readonly<Record<FieldType, JsonSchema>> = {
  text: { type: "string" },
  integer: { type: "integer" },
  number: { type: "number" },
  numeric: { type: "number" },
  bigint: { type: "string", description: "Whole number sent as a string so no digit is lost" },
  boolean: { type: "boolean" },
  date: { type: "string", format: "date" },
  timestamp: { type: "string", format: "date-time" },
};

const fieldSchema = ({ key, column, type, note }: FieldDef): JsonSchema => {
  const base = SCHEMA_OF_TYPE[type];
  const description = [note, base.description, `Column: ${column}`].filter(Boolean).join(". ");
  return { ...base, nullable: key !== "id", description };
};

const objectSchema = (description: string, fields: readonly FieldDef[]): JsonSchema => ({
  type: "object",
  description,
  properties: Object.fromEntries(fields.map((field) => [field.key, fieldSchema(field)])),
});

const filterProperties = (app: InvoiceApp): Record<string, JsonSchema> => {
  const properties: Record<string, JsonSchema> = {};
  for (const filter of app.filters) {
    const note = filter.note ? `${filter.note}. ` : "";
    if (filter.mode === "multi") {
      const all =
        filter.allValue === undefined
          ? ""
          : ` "${filter.allValue}" (any case) means no filter, the same as leaving the key out.`;
      const blank =
        filter.blankValue === undefined
          ? ""
          : ` "${filter.blankValue}" matches records with no value.`;
      properties[filter.key] = {
        type: "array",
        items: { type: "string" },
        description: `${note}Matches any of the values (a single string is accepted too). Options come from get-filter-options with filterKey "${filter.key}".${all}${blank} Column: ${filter.column}`,
      };
      continue;
    }
    const [fromKey, toKey] = filterRequestKeys(filter) as [string, string];
    const range = `Column: ${filter.column}. Both bounds inclusive, by UTC calendar day.`;
    properties[fromKey] = {
      type: "string",
      format: "date",
      description: `${note}From date. ${range}`,
    };
    properties[toKey] = { type: "string", format: "date", description: `${note}To date. ${range}` };
  }
  return properties;
};

const globalSearchSchema = (app: InvoiceApp): JsonSchema => ({
  type: "string",
  maxLength: 200,
  description:
    `Every word must match the start of a word in gold.${app.tables.invoice}.${SEARCH_VECTOR}, ` +
    "which the data team builds from the landing columns. Case-insensitive; numbers match from " +
    'their first digit. E.g. "jubecar", "IN-0000407181", "2026-07". Text with no letters or digits ' +
    "doesn't filter.",
});

export const invoiceAppSchemas = (app: InvoiceApp): Record<string, JsonSchema> => {
  const p = app.schemaPrefix;
  const table = app.tables.invoice;
  const sortKeys = [...app.sortColumns.keys()];

  return {
    [`${p}InvoiceListRow`]: objectSchema(`${app.tag} landing row (gold.${table})`, app.listFields),
    [`${p}InvoiceDetails`]: objectSchema(
      `${app.tag} Details tab (gold.${table})`,
      app.detailFields,
    ),
    [`${p}CcppRow`]: objectSchema(`${app.tag} CCPP line (gold.${app.tables.ccpp})`, app.ccppFields),
    [`${p}GetInvoicesRequest`]: {
      type: "object",
      additionalProperties: false,
      properties: {
        page: { type: "integer", minimum: 1, default: 1 },
        pageSize: { type: "integer", minimum: 1, maximum: 100, default: 10 },
        globalSearch: globalSearchSchema(app),
        sort: {
          type: "array",
          maxItems: 5,
          description: `Applied in order. Default: ${app.defaultSort.key} ${app.defaultSort.dir}.`,
          items: {
            type: "object",
            required: ["col", "dir"],
            properties: {
              col: { type: "string", enum: sortKeys },
              dir: { type: "string", enum: ["asc", "desc"] },
            },
          },
        },
        ...filterProperties(app),
      },
    },
    [`${p}FilterOptionsRequest`]: {
      type: "object",
      required: ["filterKey"],
      additionalProperties: false,
      properties: {
        filterKey: {
          type: "string",
          enum: [...app.multiFilterKeys],
          description: "The dropdown to fill. Its own current value is ignored.",
        },
        globalSearch: globalSearchSchema(app),
        ...filterProperties(app),
      },
    },
  };
};
