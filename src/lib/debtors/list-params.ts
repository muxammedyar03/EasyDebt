import type { DebtorDomainFilters } from "@/types/domain/debtor.domain";

export const OVERDUE_BUCKETS = ["7-30", "30-60", "60-90", "90+"] as const;
export const LAST_PAYMENT_OPTIONS = ["30d", "over30d", "never"] as const;
export const QUICK_FILTERS = ["overdue", "week", "big", "small"] as const;
export const SORT_KEYS = ["created_at", "name", "total_debt", "overdue_days", "last_payment"] as const;

/** A "small" debt is up to this share of the debt limit. */
export const SMALL_DEBT_SHARE = 0.2;

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const oneOf = <T extends string>(list: readonly T[], v: string | undefined): T | undefined => list.find((x) => x === v);
const amount = (v: string | undefined) => {
  if (!v) return undefined;
  const n = Number(v.replace(/\s/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

export type DebtorListQuery = {
  filters: DebtorDomainFilters;
  sortBy: (typeof SORT_KEYS)[number];
  sortOrder: "asc" | "desc";
};

/**
 * Reads the debtors page URL into list filters. Unknown values are ignored, so a hand-edited URL
 * can never reach the query layer. The status tab and the quick filter combine with AND.
 */
export function parseDebtorListParams(params: Params, debtLimit: number): DebtorListQuery {
  const status = one(params.status) || "all";
  const quick = oneOf(QUICK_FILTERS, one(params.quick));

  let minDebt = amount(one(params.minDebt));
  let maxDebt = amount(one(params.maxDebt));
  const narrowMin = (n: number) => (minDebt = minDebt === undefined ? n : Math.max(minDebt, n));
  const narrowMax = (n: number) => (maxDebt = maxDebt === undefined ? n : Math.min(maxDebt, n));

  let domainStatus: DebtorDomainFilters["status"];
  if (status === "tolangan") domainStatus = "paid_off";
  if (status === "qarzdor") {
    domainStatus = "inactive";
    narrowMin(1);
    narrowMax(debtLimit - 1);
  }
  if (status === "limitdan_oshgan") narrowMin(debtLimit);
  if (quick === "big") narrowMin(debtLimit);
  if (quick === "small") {
    narrowMin(1);
    narrowMax(Math.floor(debtLimit * SMALL_DEBT_SHARE));
  }

  const hasPhoneParam = one(params.phone);
  const sortBy = oneOf(SORT_KEYS, one(params.sortBy)) ?? "created_at";

  return {
    filters: {
      search: one(params.search) || "",
      status: domainStatus,
      isOverdue: status === "muddati_otgan" || quick === "overdue" ? true : undefined,
      minDebt,
      maxDebt,
      overdueBucket: oneOf(OVERDUE_BUCKETS, one(params.bucket)),
      lastPayment: oneOf(LAST_PAYMENT_OPTIONS, one(params.lastPayment)),
      hasPhone: hasPhoneParam === "yes" ? true : hasPhoneParam === "no" ? false : undefined,
      activeThisWeek: quick === "week" ? true : undefined,
    },
    sortBy,
    sortOrder: one(params.sortOrder) === "asc" ? "asc" : "desc",
  };
}
