export const DEBTOR_ENTRY_MODES = ["standard", "itemized"] as const;

export type DebtorEntryMode = (typeof DEBTOR_ENTRY_MODES)[number];

export const DEFAULT_DEBTOR_ENTRY_MODE: DebtorEntryMode = "standard";

export const DEBTOR_ENTRY_MODE_SETTING_KEY = "debtor_entry_mode";

export function parseDebtorEntryMode(value: string | null | undefined): DebtorEntryMode {
  return value === "itemized" ? "itemized" : "standard";
}
