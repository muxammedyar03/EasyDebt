import { PLANS, planPrice } from "../plans";
import { extendPeriod, limitsExceeded, subscriptionState, withinLimit } from "../subscription-state";

const NOW = new Date("2026-12-21T12:00:00.000Z");
const days = (n: number) => new Date(NOW.getTime() + n * 24 * 60 * 60 * 1000);

describe("subscriptionState", () => {
  it("keeps shops without a subscription row unlimited and writable", () => {
    const state = subscriptionState(null, NOW);
    expect(state.kind).toBe("legacy");
    expect(state.canWrite).toBe(true);
    expect(state.limits).toEqual({ maxUsers: null, maxDebtors: null, maxShops: 1 });
  });

  it("counts trial days and blocks writes right after the trial ends", () => {
    const row = { plan: "business", status: "TRIAL" as const, trial_ends_at: days(5), current_period_end: null };
    expect(subscriptionState(row, NOW)).toMatchObject({ kind: "trial", daysLeft: 5, canWrite: true });
    const ended = { ...row, trial_ends_at: days(-1) };
    expect(subscriptionState(ended, NOW)).toMatchObject({ kind: "expired", canWrite: false });
  });

  it("gives a paid period a grace window before read-only", () => {
    const row = { plan: "start", status: "ACTIVE" as const, trial_ends_at: null, current_period_end: days(-2) };
    expect(subscriptionState(row, NOW)).toMatchObject({ kind: "grace", canWrite: true });
    expect(subscriptionState({ ...row, current_period_end: days(-4) }, NOW)).toMatchObject({
      kind: "expired",
      canWrite: false,
    });
  });

  it("treats EXPIRED as read-only whatever the date", () => {
    const row = { plan: "pro", status: "EXPIRED" as const, trial_ends_at: null, current_period_end: days(10) };
    expect(subscriptionState(row, NOW).canWrite).toBe(false);
  });

  it("uses the plan's limits", () => {
    const row = { plan: "start", status: "ACTIVE" as const, trial_ends_at: null, current_period_end: days(10) };
    expect(subscriptionState(row, NOW).limits).toEqual({ maxUsers: 2, maxDebtors: 300, maxShops: 1 });
  });
});

describe("extendPeriod", () => {
  it("extends from the current end when it is in the future", () => {
    expect(extendPeriod(new Date("2027-01-10T00:00:00Z"), 1, NOW).toISOString()).toBe("2027-02-10T00:00:00.000Z");
  });
  it("starts from now when the period already ended", () => {
    expect(extendPeriod(new Date("2026-01-01T00:00:00Z"), 3, NOW).toISOString()).toBe("2027-03-21T12:00:00.000Z");
  });
  it("clamps to the end of a shorter month", () => {
    expect(extendPeriod(new Date("2027-01-31T00:00:00Z"), 1, NOW).toISOString()).toBe("2027-02-28T00:00:00.000Z");
  });
});

describe("limits and prices", () => {
  it("checks limits, null meaning unlimited", () => {
    expect(withinLimit(null, 10_000)).toBe(true);
    expect(withinLimit(2, 1)).toBe(true);
    expect(withinLimit(2, 2)).toBe(false);
    expect(withinLimit(300, 290, 20)).toBe(false);
  });
  it("charges 10 months for a year", () => {
    expect(planPrice("start", 12, "UZS")).toBe(planPrice("start", 1, "UZS") * 10);
  });
});

describe("account plans", () => {
  it("uses the super admin's catalog and reports a scheduled cancel", () => {
    const catalog = { ...PLANS, start: { ...PLANS.start, limits: { maxUsers: 9, maxDebtors: 9, maxShops: 2 } } };
    const row = {
      plan: "start",
      status: "ACTIVE" as const,
      trial_ends_at: null,
      current_period_end: days(10),
      cancel_at_period_end: true,
      provider: "stripe",
    };
    expect(subscriptionState(row, NOW, catalog)).toMatchObject({
      kind: "active",
      limits: { maxShops: 2 },
      cancelAtPeriodEnd: true,
      recurringProvider: "stripe",
    });
  });

  it("refuses a plan smaller than what the account already uses", () => {
    const usage = { shops: 2, maxDebtorsInShop: 500, maxUsersInShop: 2 };
    expect(limitsExceeded(usage, PLANS.start.limits)).toEqual(["shops", "debtors"]);
    expect(limitsExceeded(usage, PLANS.business.limits)).toEqual([]);
    expect(limitsExceeded(usage, PLANS.pro.limits)).toEqual([]);
  });
});
