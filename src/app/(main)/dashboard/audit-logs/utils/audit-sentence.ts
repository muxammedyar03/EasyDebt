/**
 * Plain-language line for one audit entry, e.g. "Ali 50 000 so'm to'lov qo'shdi".
 * Returns a message key and its values; the caller translates it.
 */
export type AuditSentence = { key: string; values: Record<string, string> };

const VERBS: Record<string, Record<string, string>> = {
  DEBT: {
    CREATE: "debtAdded",
    DEBT_ADDED: "debtAdded",
    UPDATE: "debtUpdated",
    DEBT_UPDATED: "debtUpdated",
    DELETE: "debtDeleted",
  },
  PAYMENT: {
    CREATE: "paymentAdded",
    PAYMENT_ADDED: "paymentAdded",
    UPDATE: "paymentUpdated",
    PAYMENT_UPDATED: "paymentUpdated",
    DELETE: "paymentDeleted",
  },
  DEBTOR: { CREATE: "debtorCreated", UPDATE: "debtorUpdated", DELETE: "debtorDeleted" },
  COMPANY: { CREATE: "companyCreated", UPDATE: "companyUpdated", DELETE: "companyDeleted" },
  COMPANY_DEBT: { CREATE: "companyDebtAdded", UPDATE: "companyDebtUpdated", DELETE: "companyDebtDeleted" },
  COMPANY_PAYMENT: { CREATE: "companyPaymentAdded", UPDATE: "companyPaymentUpdated", DELETE: "companyPaymentDeleted" },
  PAYMENT_REMINDER: { CREATE: "reminderCreated", UPDATE: "reminderUpdated", DELETE: "reminderDeleted" },
  SETTINGS: { UPDATE: "settingsUpdated", CREATE: "settingsUpdated" },
  USER: { CREATE: "userCreated", UPDATE: "userUpdated", DELETE: "userDeleted" },
};

const ANY_ENTITY: Record<string, string> = {
  LOGIN: "login",
  LOGOUT: "logout",
  IMPORT: "imported",
  EXPORT: "exported",
  UNDO: "undone",
  CANCEL: "cancelled",
  DEBT_ADDED: "debtAdded",
  PAYMENT_ADDED: "paymentAdded",
  DEBT_UPDATED: "debtUpdated",
  PAYMENT_UPDATED: "paymentUpdated",
};

export function auditSentence(input: {
  action: string;
  entityType: string;
  who: string;
  amount: string | null;
  subject: string | null;
}): AuditSentence {
  const verb =
    ANY_ENTITY[input.action] && !VERBS[input.entityType]?.[input.action]
      ? ANY_ENTITY[input.action]
      : (VERBS[input.entityType]?.[input.action] ?? "generic");
  const withAmount = input.amount && (verb.endsWith("Added") || verb === "undone" || verb === "cancelled");
  return {
    key: `sentence.${verb}${withAmount ? "Amount" : ""}`,
    values: { who: input.who, amount: input.amount ?? "", subject: input.subject ?? "", action: input.action },
  };
}
