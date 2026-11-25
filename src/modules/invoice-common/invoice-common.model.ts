import type { QueryResultRow } from "pg";
import getPool from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import {
  ccppCountSql,
  ccppPageSql,
  invoiceDetailsSql,
  invoiceExistsSql,
  qualifiedTable,
} from "./invoice-common.sql.js";
import type { AppTables, FieldDef } from "./invoice-common.types.js";

const goldTable = (table: string): string => qualifiedTable(getConfig().goldSchema, table);

/** One invoice by record id, or undefined if it doesn't exist or is soft-deleted. */
export const queryInvoiceDetails = async <Row extends QueryResultRow>(
  tables: AppTables,
  fields: readonly FieldDef[],
  id: string,
): Promise<Row | undefined> => {
  const result = await getPool().query<Row>(invoiceDetailsSql(goldTable(tables.invoice), fields), [
    id,
  ]);
  return result.rows[0];
};

export const queryInvoiceExists = async (tables: AppTables, id: string): Promise<boolean> => {
  const result = await getPool().query<{ exists: boolean }>(
    invoiceExistsSql(goldTable(tables.invoice)),
    [id],
  );
  return result.rows[0]?.exists ?? false;
};

export const queryCcppPage = async <Row extends QueryResultRow>(
  tables: AppTables,
  fields: readonly FieldDef[],
  invoiceId: string,
  pageSize: number,
  offset: number,
): Promise<Row[]> => {
  const result = await getPool().query<Row>(ccppPageSql(goldTable(tables.ccpp), fields), [
    invoiceId,
    pageSize,
    offset,
  ]);
  return result.rows;
};

export const countCcpp = async (tables: AppTables, invoiceId: string): Promise<number> => {
  // COUNT(*) is BIGINT, which pg returns as a string.
  const result = await getPool().query<{ total: string }>(ccppCountSql(goldTable(tables.ccpp)), [
    invoiceId,
  ]);
  return Number.parseInt(result.rows[0]?.total ?? "0", 10);
};
