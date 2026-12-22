export type RecentActionIcon = "company" | "debtor" | "export" | "import" | "user" | "settings" | "reminder" | "system";
export type RecentActionMoneyKind = "debt" | "payment" | null;

const COMPANY_ENTITIES = new Set([
  "COMPANY",
  "COMPANY_DEBT",
  "COMPANY_PAYMENT",
  "COMPANY_PAYMENT_RECEIPT",
  "COMPANY_DEBT_RECEIPT",
]);
const DEBTOR_ENTITIES = new Set(["DEBTOR", "DEBT", "PAYMENT"]);

/** Which icon goes left of the entity name (building = company, person = debtor, arrow = export). */
export function recentActionIcon(action: string, entityType: string): RecentActionIcon {
  if (action === "EXPORT") return "export";
  if (action === "IMPORT") return "import";
  if (COMPANY_ENTITIES.has(entityType)) return "company";
  if (DEBTOR_ENTITIES.has(entityType)) return "debtor";
  if (entityType === "USER") return "user";
  if (entityType === "SETTINGS") return "settings";
  if (entityType === "PAYMENT_REMINDER") return "reminder";
  return "system";
}

/** Debt = money owed (shown with "+" and the danger tint), payment = money in ("−", success tint). */
export function recentActionMoneyKind(action: string, entityType: string): RecentActionMoneyKind {
  if (action === "DEBT_ADDED" || action === "DEBT_UPDATED") return "debt";
  if (action === "PAYMENT_ADDED" || action === "PAYMENT_UPDATED") return "payment";
  if (entityType === "DEBT" || entityType === "COMPANY_DEBT") return "debt";
  if (entityType === "PAYMENT" || entityType === "COMPANY_PAYMENT") return "payment";
  return null;
}
