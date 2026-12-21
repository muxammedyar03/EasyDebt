import { prisma } from "@/lib/prisma";
import type { ExportTable } from "./csv";

export const EXPORT_BATCH_SIZE = 1000;

type Column = { header: string; value: (row: Record<string, unknown>) => unknown };

const plain = (key: string): Column => ({ header: key, value: (row) => row[key] });
const money = (key: string): Column => ({
  header: key,
  value: (row) => (row[key] === null || row[key] === undefined ? "" : String(row[key])),
});

/** Columns exported for each table, in order. Sensitive credentials and receipt file paths are left out. */
export const EXPORT_COLUMNS: Record<ExportTable, Column[]> = {
  debtors: [
    plain("id"),
    plain("external_id"),
    plain("first_name"),
    plain("last_name"),
    plain("phone_number"),
    plain("address"),
    money("total_debt"),
    plain("last_payment_date"),
    plain("overdue_since"),
    plain("is_overdue"),
    plain("created_at"),
  ],
  debts: [
    plain("id"),
    plain("external_id"),
    plain("debtor_id"),
    money("amount"),
    plain("description"),
    plain("created_at"),
    plain("reverses_debt_id"),
  ],
  payments: [
    plain("id"),
    plain("external_id"),
    plain("debtor_id"),
    money("amount"),
    plain("payment_type"),
    plain("note"),
    plain("resets_rating"),
    plain("created_at"),
    plain("reverses_payment_id"),
  ],
  companies: [
    plain("id"),
    plain("external_id"),
    plain("name"),
    plain("contact_person"),
    plain("phone_number"),
    plain("address"),
    money("total_debt"),
    plain("last_payment_date"),
    plain("last_debt_date"),
    plain("is_overdue"),
    plain("created_at"),
  ],
  company_debts: [
    plain("id"),
    plain("external_id"),
    plain("company_id"),
    money("amount"),
    plain("note"),
    plain("created_at"),
    plain("reverses_company_debt_id"),
  ],
  company_payments: [
    plain("id"),
    plain("external_id"),
    plain("company_id"),
    money("amount"),
    plain("payment_type"),
    plain("note"),
    plain("created_at"),
    plain("reverses_company_payment_id"),
  ],
};

/**
 * Reads one shop's rows in id order, a batch at a time, so large shops never load fully into memory.
 * Every query is filtered by client_id.
 */
export async function* readShopRows(clientId: number, table: ExportTable): AsyncGenerator<Record<string, unknown>[]> {
  let lastId = 0;
  for (;;) {
    const where = { client_id: clientId, id: { gt: lastId } };
    const args = { where, orderBy: { id: "asc" as const }, take: EXPORT_BATCH_SIZE };
    const rows = await (table === "debtors"
      ? prisma.debtor.findMany(args)
      : table === "debts"
        ? prisma.debt.findMany(args)
        : table === "payments"
          ? prisma.payment.findMany(args)
          : table === "companies"
            ? prisma.company.findMany(args)
            : table === "company_debts"
              ? prisma.companyDebt.findMany(args)
              : prisma.companyPayment.findMany(args));
    if (rows.length === 0) return;
    yield rows as unknown as Record<string, unknown>[];
    lastId = rows[rows.length - 1].id as number;
    if (rows.length < EXPORT_BATCH_SIZE) return;
  }
}
