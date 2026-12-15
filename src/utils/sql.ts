/**
 * Small SQL helpers. Schema, table and column names always come from code or config, never from a
 * request; they are still checked so a typo or a bad env value can't produce unsafe SQL.
 */

const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

export const assertIdentifier = (value: string, what: string): void => {
  if (!IDENTIFIER.test(value)) throw new Error(`Invalid ${what}: ${value}`);
};

/** `schema.table`, with both parts checked. */
export const qualifiedTable = (schema: string, table: string): string => {
  assertIdentifier(schema, "schema name");
  assertIdentifier(table, "table name");
  return `${schema}.${table}`;
};

/**
 * Free text → a `to_tsquery('simple', …)` string where every word must match the start of a word
 * in the vector: "gui pal" → `gui:* & pal:*`. Anything that isn't a letter or digit separates words,
 * as in the email part of the user search vector, so `guido.paladino@` works too.
 *
 * The 'simple' parser keeps a sign on a number: a phone stays `'+918986578909'`, and a number after
 * a hyphen gets a minus, so `IN-0000407181` is `'in' '-0000407181'` and `2026-07-02` is
 * `'2026' '-07' '-02'`. A run of digits therefore also matches with a leading `+` or `-`: "9189"
 * finds +918986578909, "IN-0000407181" and "2026-07" find what they look like. Numbers match from
 * the start.
 *
 * Words hold only letters and digits, so the user's text can't add tsquery operators.
 * Undefined when no word is left.
 */
export const prefixTsQuery = (text: string, maxWords = 8): string | undefined => {
  const words = text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, maxWords);
  if (words.length === 0) return undefined;
  return words
    .map((word) => (/^[0-9]+$/.test(word) ? `(${word}:* | +${word}:* | -${word}:*)` : `${word}:*`))
    .join(" & ");
};
