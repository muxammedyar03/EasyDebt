import { dateLimits, listOrder } from "../debtor-list-query";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2026-12-21T12:00:00Z");
const ago = (n: number) => new Date(now.getTime() - n * DAY).getTime();

describe("dateLimits", () => {
  it("turns an overdue bucket into a start-date window", () => {
    const mid = dateLimits({ overdueBucket: "30-60" }, now);
    expect(mid.overdueStartedBefore?.getTime()).toBe(ago(30));
    expect(mid.overdueStartedAfter?.getTime()).toBe(ago(60));
  });

  it("leaves the upper bound open for 90+", () => {
    const open = dateLimits({ overdueBucket: "90+" }, now);
    expect(open.overdueStartedBefore?.getTime()).toBe(ago(90));
    expect(open.overdueStartedAfter).toBeUndefined();
  });

  it("maps last payment and weekly filters to one cutoff each", () => {
    expect(dateLimits({ lastPayment: "30d" }, now).paidSince?.getTime()).toBe(ago(30));
    expect(dateLimits({ lastPayment: "over30d" }, now).paidBefore?.getTime()).toBe(ago(30));
    expect(dateLimits({ lastPayment: "never" }, now).paidSince).toBeUndefined();
    expect(dateLimits({ activeThisWeek: true }, now).weekStart?.getTime()).toBe(ago(7));
    expect(dateLimits({}, now)).toEqual({
      overdueStartedBefore: undefined,
      overdueStartedAfter: undefined,
      paidSince: undefined,
      paidBefore: undefined,
      weekStart: undefined,
      overdueCustomBefore: undefined,
      overdueCustomAfter: undefined,
      paidCustomBefore: undefined,
      paidCustomAfter: undefined,
    });
  });
});

describe("custom day ranges", () => {
  it("includes both ends: 5..10 days means the start is in (now-11d, now-5d]", () => {
    const l = dateLimits({ overdueMinDays: 5, overdueMaxDays: 10, paidMinDays: 0, paidMaxDays: 2 }, now);
    expect(l.overdueCustomBefore?.getTime()).toBe(ago(5));
    expect(l.overdueCustomAfter?.getTime()).toBe(ago(11));
    expect(l.paidCustomBefore?.getTime()).toBe(ago(0));
    expect(l.paidCustomAfter?.getTime()).toBe(ago(3));
  });
});

describe("listOrder", () => {
  it("only accepts known sort keys (falls back to created_at)", () => {
    expect(() => listOrder("overdue_days", "desc")).not.toThrow();
    expect(() => listOrder("last_payment", "asc")).not.toThrow();
    expect(() => listOrder("1; DROP TABLE debtors", "asc")).not.toThrow();
  });
});

describe("listPredicate tag and limit filters", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { listPredicate } = require("../debtor-list-query") as typeof import("../debtor-list-query");
  it("binds the tag as a parameter and compares each debtor with its own limit first", () => {
    const sql = listPredicate(1, { tag: "qo'shni", overLimitOf: 1000 }, now);
    expect(sql.sql).toContain("= ANY(tags)");
    expect(sql.sql).toContain("total_debt > COALESCE(debt_limit, ");
    expect(sql.values).toEqual(expect.arrayContaining([1, "qo'shni", 1000]));
    expect(sql.sql).not.toContain("qo'shni");
  });
  it("keeps the within-limit filter to debtors who owe something", () => {
    const sql = listPredicate(1, { withinLimitOf: 500 }, now);
    expect(sql.sql).toContain("total_debt > 0 AND total_debt <= COALESCE(debt_limit, ");
  });
});
