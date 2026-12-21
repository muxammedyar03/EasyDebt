/**
 * Per-shop CSV exports for analytics (Excel, pandas, BI tools).
 * Each table is an explicit column list: adding a column is a deliberate change here.
 */

export const EXPORT_TABLES = [
  "debtors",
  "debts",
  "payments",
  "companies",
  "company_debts",
  "company_payments",
] as const;
export type ExportTable = (typeof EXPORT_TABLES)[number];

export function isExportTable(value: string): value is ExportTable {
  return (EXPORT_TABLES as readonly string[]).includes(value);
}

/** Spreadsheet programs run cells starting with these characters as formulas. */
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = value instanceof Date ? value.toISOString() : String(value);
  if (FORMULA_PREFIX.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function csvLine(values: unknown[]): string {
  return values.map(csvCell).join(",") + "\r\n";
}

/** Byte-order mark so Excel reads the file as UTF-8. */
export const CSV_BOM = "\uFEFF";
