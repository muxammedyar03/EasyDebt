import type { DebtorDomainFilters } from "@/types/domain/debtor.domain";

export const OVERDUE_BUCKETS = ["7-30", "30-60", "60-90", "90+"] as const;
export const LAST_PAYMENT_OPTIONS = ["30d", "over30d", "never"] as const;
export const QUICK_FILTERS = ["week", "big", "small"] as const;
export const SORT_KEYS = ["created_at", "overdue_days", "last_payment"] as const;
export const RATINGS = ["high", "medium", "critical"] as const;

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

const MAX_DAYS = 3650;
const days = (v: string | undefined) => {
  if (!v || !/^\d+$/.test(v.trim())) return undefined;
  const n = Number(v);
  return n <= MAX_DAYS ? n : undefined;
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
  // Each debtor's own limit, when set, replaces the shop-wide one.
  const withinLimitOf = status === "qarzdor" ? debtLimit : undefined;
  if (status === "qarzdor") domainStatus = "inactive";
  const overLimitOf = status === "limitdan_oshgan" ? debtLimit : undefined;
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
      isOverdue: status === "muddati_otgan" ? true : undefined,
      minDebt,
      maxDebt,
      overdueBucket: oneOf(OVERDUE_BUCKETS, one(params.bucket)),
      lastPayment: oneOf(LAST_PAYMENT_OPTIONS, one(params.lastPayment)),
      hasPhone: hasPhoneParam === "yes" ? true : hasPhoneParam === "no" ? false : undefined,
      overdueMinDays: days(one(params.overdueFrom)),
      overdueMaxDays: days(one(params.overdueTo)),
      paidMinDays: days(one(params.paidFrom)),
      paidMaxDays: days(one(params.paidTo)),
      activeThisWeek: quick === "week" ? true : undefined,
      tag: one(params.tag)?.trim().slice(0, 32) || undefined,
      overLimitOf,
      withinLimitOf,
      rating: oneOf(RATINGS, one(params.rating)),
    },
    sortBy,
    sortOrder: one(params.sortOrder) === "asc" ? "asc" : "desc",
  };
}
