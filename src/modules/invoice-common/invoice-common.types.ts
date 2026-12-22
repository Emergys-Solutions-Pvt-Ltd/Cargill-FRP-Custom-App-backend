/**
 * Shared shapes for the three FRP apps (Rosario GO, Freight Processing, LATAM).
 * Each app module supplies a definition (tables, field and filter lists); SQL, validation,
 * handlers and Swagger schemas are generated from it.
 */

import type { AttachmentFileType } from "../../utils/s3Utils.js";

/**
 * Column type as declared in frp_ddl.sql. It decides how the value is selected and returned:
 * - `text` VARCHAR/TEXT → string
 * - `integer` INTEGER, `number` DOUBLE PRECISION → number
 * - `numeric` NUMERIC(p,s) → number (selected as float8; pg would return a string)
 * - `bigint` BIGINT → string, so no digit is lost
 * - `boolean` → boolean
 * - `date` DATE → `YYYY-MM-DD` string (formatted in SQL, so the server time zone can't shift the day)
 * - `timestamp` TIMESTAMP → ISO date-time (stored values are read as UTC, see config/db.ts)
 */
export type FieldType =
  "text" | "integer" | "number" | "numeric" | "bigint" | "boolean" | "date" | "timestamp";

/** One API field mapped to one gold column (from the screen field-mapping sheet or Figma). */
export interface FieldDef<K extends string = string> {
  /** Key in the JSON response. */
  readonly key: K;
  /** Column in the gold table, e.g. `col_bmcrf_vendor_name__c`. */
  readonly column: string;
  readonly type: FieldType;
  /** Shown in Swagger. Use it to flag provisional mappings (`TODO(mapping)` in code too). */
  readonly note?: string;
}

/**
 * A landing-page column. Global search doesn't use this list: it matches the table's search vector,
 * which the data team builds from the landing columns (see SEARCH_VECTOR in invoice-common.sql.ts).
 */
export interface ListFieldDef<K extends string = string> extends FieldDef<K> {
  /** Default true. Figma shows a sort icon on every landing column. */
  readonly sortable?: boolean;
}

/**
 * A landing-page filter.
 * - `multi`: request key `<key>: string[]`, matches any of the values. Text columns only.
 * - `dateRange`: request keys `<key>From` / `<key>To` (`YYYY-MM-DD`, both inclusive). Date/timestamp columns only.
 */
export interface FilterDef {
  readonly key: string;
  readonly column: string;
  readonly type: FieldType;
  readonly mode: "multi" | "dateRange";
  readonly note?: string;
  /**
   * `multi` only. A value meaning "no filter" (e.g. `All`), matched case-insensitively: if the
   * request lists it, the filter is ignored, the same as leaving the key out.
   */
  readonly allValue?: string;
  /**
   * `multi` only. The option shown for rows with no value (e.g. `None`): filter-options lists it
   * when NULL or blank rows exist, and selecting it matches those rows (and any stored as this text).
   */
  readonly blankValue?: string;
}

export type SortDir = "asc" | "desc";

export interface SortItem {
  col: string;
  dir: SortDir;
}

/** The invoice and CCPP tables of one app, without the schema. */
export interface AppTables {
  readonly invoice: string;
  readonly ccpp: string;
}

/** Email columns on the invoice table. `to`/`cc` exist only on LATAM. */
export interface EmailColumns {
  readonly from: string;
  readonly subject: string;
  readonly body: string;
  readonly receivedAt: string;
  readonly to?: string;
  readonly cc?: string;
}

/** What an app module declares. Checked once by `defineInvoiceApp`. */
export interface InvoiceAppConfig {
  /** Route prefix and log label: `fp`, `rso`, `lfp`. */
  readonly code: string;
  /** Prefix of the generated Swagger schema names, e.g. `Fp` → `FpInvoiceDetails`. */
  readonly schemaPrefix: string;
  /** Swagger tag. */
  readonly tag: string;
  readonly tables: AppTables;
  readonly listFields: readonly ListFieldDef[];
  readonly defaultSort: { readonly key: string; readonly dir: SortDir };
  readonly filters: readonly FilterDef[];
  readonly detailFields: readonly FieldDef[];
  readonly ccppFields: readonly FieldDef[];
  readonly email: EmailColumns;
  /** CCPP tab default page size (Figma shows 8). */
  readonly ccppPageSize: number;
}

/** A checked definition plus lookups built once at module load. */
export interface InvoiceApp extends InvoiceAppConfig {
  /** Sortable landing key → column. */
  readonly sortColumns: ReadonlyMap<string, string>;
  readonly multiFilterKeys: readonly string[];
}

// ─── Typed rows derived from field lists ───────────────────────────────────────

type TsTypeOf<T extends FieldType> = T extends "text" | "bigint" | "date"
  ? string
  : T extends "integer" | "number" | "numeric"
    ? number
    : T extends "boolean"
      ? boolean
      : T extends "timestamp"
        ? Date
        : never;

/** Response row type of a field list declared `as const`. Every value may be null. */
export type RowOf<F extends readonly FieldDef[]> = {
  [D in F[number] as D["key"]]: TsTypeOf<D["type"]> | null;
};

// ─── Requests and responses ────────────────────────────────────────────────────

/** Request body for endpoints that take one invoice. */
export interface InvoiceIdBody {
  /** Salesforce record id of the invoice (`col_id`), as returned by the landing list. */
  id: string;
}

/** Request body for the paginated CCPP endpoint. */
export interface CcppPageBody extends InvoiceIdBody {
  page: number;
  pageSize: number;
}

/**
 * Landing list body (validated by the generated Joi schema). Filter keys are flat, as in the HR
 * ticket list: `status: ["Settled"]`, `invoiceDateFrom: "2026-07-01"`, …
 */
export interface InvoiceListBody extends Record<string, unknown> {
  page: number;
  pageSize: number;
  globalSearch?: string;
  sort: SortItem[];
}

/** Filter-options body: which dropdown to fill, plus the filters currently applied. */
export interface FilterOptionsBody extends Record<string, unknown> {
  filterKey: string;
  globalSearch?: string;
}

/** Search and filters, normalised from a request body. */
export interface InvoiceQuery {
  globalSearch?: string | undefined;
  /** Multi-select filter key → values (only non-empty ones). */
  multi: ReadonlyMap<string, readonly string[]>;
  /** Date-range filter key → bounds (`YYYY-MM-DD`). */
  ranges: ReadonlyMap<string, { from?: string | undefined; to?: string | undefined }>;
}

/** Same envelope as every list in the API. */
export interface Pagination {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface InvoicePage<Row> {
  invoices: Row[];
  pagination: Pagination;
}

export interface CcppPage<Row> {
  ccpp: Row[];
  pagination: Pagination;
}

export interface FilterOptions {
  filterKey: string;
  options: string[];
  /** True when there were more than MAX_FILTER_OPTIONS values; narrow with search or other filters. */
  truncated: boolean;
}

export interface InvoiceEmail {
  id: string;
  invoiceId: string | null;
  from: string | null;
  /** Recipients, split on `;`/`,`. Null for apps without a To column (Rosario GO, Freight Processing). */
  to: string[] | null;
  cc: string[] | null;
  subject: string | null;
  /** As stored; may be HTML. The frontend must sanitize it before rendering. */
  body: string | null;
  receivedAt: Date | null;
}

/** One attachment of an invoice. Storage paths are never exposed; use /attachments/get-link. */
export interface AttachmentRow {
  attachmentId: string;
  fileName: string | null;
  contentType: string | null;
  /** From the extension, falling back to contentType. Remedyforce stores no document category. */
  fileType: AttachmentFileType;
  sizeBytes: number | null;
  description: string | null;
  createdDate: Date | null;
  lastModifiedDate: Date | null;
  uploadedBy: string | null;
  /** Number of recorded downloads (rows in the download history). */
  downloadCount: number;
}

/** An attachment as the query returns it; the service adds fileType. */
export type AttachmentDbRow = Omit<AttachmentRow, "fileType">;
