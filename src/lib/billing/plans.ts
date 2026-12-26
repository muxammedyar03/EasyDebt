/**
 * Subscription plans (tariffs). Pure and client-safe: the landing page, the billing page and the
 * server all read prices and limits from here.
 *
 * PRICES ARE PLACEHOLDERS. Change them here before going live; nothing else needs to change.
 */
import type { CurrencyCode } from "@/lib/shop-locale";

export const PLAN_IDS = ["start", "business", "pro"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

/** Days a newly registered shop can use everything before it has to pay. */
export const TRIAL_DAYS = 14;

/** After a paid period ends the shop keeps full access for a few days before it becomes read-only. */
export const GRACE_DAYS = 3;

/** Months a shop can pay for at once, with the number of months it is charged for. */
export const BILLING_PERIODS = [
  { months: 1, chargedMonths: 1 },
  { months: 3, chargedMonths: 3 },
  { months: 12, chargedMonths: 10 },
] as const;
export type BillingMonths = (typeof BILLING_PERIODS)[number]["months"];

export type PlanLimits = {
  /** Staff accounts in the shop (the owner included). null means no limit. */
  maxUsers: number | null;
  /** Debtors in the shop. null means no limit. */
  maxDebtors: number | null;
  /** Shops in the account, the main shop included. null means no limit. */
  maxShops: number | null;
};

export type Plan = {
  id: PlanId;
  limits: PlanLimits;
  /** Monthly price in each shop currency. */
  monthlyPrice: Record<CurrencyCode, number>;
  highlighted?: boolean;
  /** False hides the plan from new purchases; shops already on it keep it. */
  active?: boolean;
};

/** Every plan, as the super admin has set it (see plan-catalog.ts) or the defaults below. */
export type PlanCatalog = Record<PlanId, Plan>;

export const PLANS: PlanCatalog = {
  start: {
    id: "start",
    limits: { maxUsers: 2, maxDebtors: 300, maxShops: 1 },
    monthlyPrice: { UZS: 99_000, KZT: 3_900, RUB: 690, KGS: 690, TJS: 85, USD: 8, EUR: 7 },
  },
  business: {
    id: "business",
    limits: { maxUsers: 5, maxDebtors: 2_000, maxShops: 3 },
    monthlyPrice: { UZS: 199_000, KZT: 7_900, RUB: 1_390, KGS: 1_390, TJS: 170, USD: 16, EUR: 15 },
    highlighted: true,
  },
  pro: {
    id: "pro",
    limits: { maxUsers: null, maxDebtors: null, maxShops: null },
    monthlyPrice: { UZS: 349_000, KZT: 13_900, RUB: 2_490, KGS: 2_490, TJS: 300, USD: 28, EUR: 26 },
  },
};

/** Plan a self-registered shop gets during its trial. */
export const TRIAL_PLAN: PlanId = "business";

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === "string" && (PLAN_IDS as readonly string[]).includes(value);
}

export function isBillingMonths(value: unknown): value is BillingMonths {
  return BILLING_PERIODS.some((p) => p.months === value);
}

export function getPlan(id: string | null | undefined, catalog: PlanCatalog = PLANS): Plan | null {
  return isPlanId(id) ? catalog[id] : null;
}

export function isPlanActive(plan: Plan): boolean {
  return plan.active !== false;
}

/** Total to pay for `months` of `plan` in `currency`. */
export function planPrice(
  plan: PlanId,
  months: BillingMonths,
  currency: CurrencyCode,
  catalog: PlanCatalog = PLANS,
): number {
  const period = BILLING_PERIODS.find((p) => p.months === months);
  if (!period) throw new Error(`Unsupported billing period: ${months}`);
  return catalog[plan].monthlyPrice[currency] * period.chargedMonths;
}

/** Plan ranks for telling an upgrade from a downgrade. */
export function planRank(id: PlanId): number {
  return PLAN_IDS.indexOf(id);
}
