/** Pure subscription rules (no database access), shared by the server and the UI. */
import type { AccountUsage } from "./account";
import { GRACE_DAYS, getPlan, PLANS, type PlanCatalog, type PlanId, type PlanLimits } from "./plans";

export type SubscriptionRow = {
  plan: string;
  status: "TRIAL" | "ACTIVE" | "EXPIRED" | "CANCELED";
  trial_ends_at: Date | string | null;
  current_period_end: Date | string | null;
  cancel_at_period_end?: boolean | null;
  provider?: string | null;
};

export type SubscriptionKind = "legacy" | "trial" | "active" | "grace" | "expired";

export type SubscriptionState = {
  kind: SubscriptionKind;
  plan: PlanId | null;
  /** When the current trial or paid period ends (null for legacy shops). */
  endsAt: Date | null;
  /** Whole days left until endsAt, never negative (null for legacy shops). */
  daysLeft: number | null;
  /** False once the shop is read-only. */
  canWrite: boolean;
  limits: PlanLimits;
  /** The owner canceled: the subscription will not renew after endsAt. */
  cancelAtPeriodEnd: boolean;
  /** Renews by itself through this provider (e.g. "stripe"), or null for prepaid periods. */
  recurringProvider: string | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;
/**
 * Shops from before subscriptions: no limits on their own shop, but extra shops need a plan, so an old
 * free shop cannot open any number of free branches.
 */
const LEGACY_LIMITS: PlanLimits = { maxUsers: null, maxDebtors: null, maxShops: 1 };
const UNKNOWN_PLAN_LIMITS: PlanLimits = { maxUsers: null, maxDebtors: null, maxShops: 1 };

function toDate(value: Date | string | null): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Shops created before subscriptions existed have no row: they keep working with no limits
 * until a super admin gives them a plan, so deploying this never locks an existing shop.
 */
export function subscriptionState(
  row: SubscriptionRow | null,
  now: Date = new Date(),
  catalog: PlanCatalog = PLANS,
): SubscriptionState {
  if (!row)
    return {
      kind: "legacy",
      plan: null,
      endsAt: null,
      daysLeft: null,
      canWrite: true,
      limits: LEGACY_LIMITS,
      cancelAtPeriodEnd: false,
      recurringProvider: null,
    };

  const plan = getPlan(row.plan, catalog);
  const limits = plan?.limits ?? UNKNOWN_PLAN_LIMITS;
  const endsAt = row.status === "TRIAL" ? toDate(row.trial_ends_at) : toDate(row.current_period_end);
  const daysLeft = endsAt ? Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / DAY_MS)) : 0;
  const base = {
    plan: plan?.id ?? null,
    endsAt,
    daysLeft,
    limits,
    cancelAtPeriodEnd: row.status === "CANCELED" || Boolean(row.cancel_at_period_end),
    recurringProvider: row.provider ?? null,
  };

  if (row.status === "EXPIRED" || !endsAt) return { ...base, kind: "expired", canWrite: false };
  if (now.getTime() <= endsAt.getTime()) {
    return { ...base, kind: row.status === "TRIAL" ? "trial" : "active", canWrite: true };
  }
  // A paid (or canceled-but-paid) period gets a short grace window; a trial does not.
  if (row.status !== "TRIAL" && now.getTime() <= endsAt.getTime() + GRACE_DAYS * DAY_MS) {
    return { ...base, kind: "grace", canWrite: true };
  }
  return { ...base, kind: "expired", canWrite: false };
}

/**
 * New period end after paying for `months`: extends from the current end when it is still in the
 * future (paying early loses nothing), otherwise from now.
 */
export function extendPeriod(currentEnd: Date | null, months: number, now: Date = new Date()): Date {
  const start = currentEnd && currentEnd.getTime() > now.getTime() ? currentEnd : now;
  const next = new Date(start.getTime());
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next;
}

/** Whether one more record fits under a limit (null means unlimited). */
export function withinLimit(limit: number | null, currentCount: number, adding = 1): boolean {
  return limit === null || currentCount + adding <= limit;
}

/** Which limits of `limits` the account's current usage would break (empty when it fits). */
export function limitsExceeded(usage: AccountUsage, limits: PlanLimits): Array<"shops" | "debtors" | "users"> {
  const over: Array<"shops" | "debtors" | "users"> = [];
  if (limits.maxShops !== null && usage.shops > limits.maxShops) over.push("shops");
  if (limits.maxDebtors !== null && usage.maxDebtorsInShop > limits.maxDebtors) over.push("debtors");
  if (limits.maxUsers !== null && usage.maxUsersInShop > limits.maxUsers) over.push("users");
  return over;
}
