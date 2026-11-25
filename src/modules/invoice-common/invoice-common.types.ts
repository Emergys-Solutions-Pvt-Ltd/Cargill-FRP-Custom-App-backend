/**
 * Shared shapes for the three FRP apps (Rosario GO, Freight Processing, LATAM).
 * Each app module supplies its own tables and field lists; the SQL is shared.
 */

/** One API field mapped to one gold column (from the screen field-mapping sheet). */
export interface FieldDef<K extends string = string> {
  /** Key in the JSON response. */
  key: K;
  /** Column in the gold table, e.g. `col_bmcrf_vendor_name__c`. */
  column: string;
  /** `date` returns a DATE column as `YYYY-MM-DD` text, so the server time zone can't shift the day. */
  kind?: "date";
}

/**
 * Compile-time check that a field list covers every key of its response type:
 * `AssertNever<Exclude<keyof Row, (typeof FIELDS)[number]["key"]>>` fails to compile if a key is missing.
 */
export type AssertNever<T extends never> = T;

/** The invoice and CCPP tables of one app, without the schema. */
export interface AppTables {
  invoice: string;
  ccpp: string;
}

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

/** Same envelope as the ticket list. */
export interface Pagination {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface CcppPage<Row> {
  ccpp: Row[];
  pagination: Pagination;
}
