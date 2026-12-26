/** Explicit inventory: adding a tenant model requires updating backup coverage. */
export const TENANT_BACKUP_TABLES = [
  "users",
  "client_permissions",
  "user_permissions",
  "settings",
  "debtors",
  "companies",
  "debts",
  "payments",
  "debtor_daily_snapshots",
  "payment_reminders",
  "company_debts",
  "company_payments",
  "company_daily_snapshots",
  "notifications",
  "audit_logs",
  "import_history",
  "push_subscriptions",
  "user_push_preferences",
  "push_deliveries",
] as const;
export type BackupTable = (typeof TENANT_BACKUP_TABLES)[number];
/**
 * Tables with client_id that are deliberately NOT in a shop backup: billing is platform data, and
 * restoring an old backup must never change what a shop has paid for. The Telegram outbox is transient.
 */
export const NOT_BACKED_UP_TABLES = ["subscriptions", "billing_invoices", "telegram_messages"] as const;
export const USER_SCOPED = new Set<BackupTable>(["push_subscriptions", "user_push_preferences"]);
export const APPEND_ONLY = new Set<BackupTable>(["audit_logs", "import_history"]);
export const MONEY_COLUMNS: Partial<Record<BackupTable, string[]>> = {
  debtors: ["total_debt"],
  companies: ["total_debt"],
  debts: ["amount"],
  payments: ["amount"],
  company_debts: ["amount"],
  company_payments: ["amount"],
  company_daily_snapshots: ["total_outstanding_debt", "debts_sum", "payments_sum"],
  debtor_daily_snapshots: ["total_outstanding_debt", "debts_sum", "payments_sum"],
};
