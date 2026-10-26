const pad = (n: number) => String(n).padStart(2, '0');

/** DATE column -> "YYYY-MM-DD" (db/pool.ts parses DATE as a UTC midnight Date). */
export const toIsoDate = (value: Date | null | undefined): string | null =>
  value ? value.toISOString().slice(0, 10) : null;

/** DATETIME2 -> "YYYY-MM-DD hh:mm AM" as shown in the Invoices grid. */
export const toDisplayDateTime = (value: Date | null | undefined): string | null => {
  if (!value) return null;
  const hours = value.getUTCHours();
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${toIsoDate(value)} ${pad(h12)}:${pad(value.getUTCMinutes())} ${hours < 12 ? 'AM' : 'PM'}`;
};

/** DATETIME2 -> "DD/MM/YYYY HH:mm" as shown on Invoice Detail. */
export const toDayFirstDateTime = (value: Date | null | undefined): string | null => {
  if (!value) return null;
  return `${pad(value.getUTCDate())}/${pad(value.getUTCMonth() + 1)}/${value.getUTCFullYear()} ${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}`;
};

/** DECIMAL columns arrive as numbers; the UI expects fixed 2-dp strings. */
export const toMoney = (value: number | null | undefined): string | null =>
  value === null || value === undefined ? null : Number(value).toFixed(2);

/** Plain numeric string without trailing zeros (CCPP / line item quantities). */
export const toNumberString = (value: number | null | undefined): string | null =>
  value === null || value === undefined ? null : String(Number(value));
