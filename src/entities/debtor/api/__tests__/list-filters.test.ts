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
    });
  });
});

describe("listOrder", () => {
  it("only accepts known sort keys (falls back to created_at)", () => {
    expect(() => listOrder("overdue_days", "desc")).not.toThrow();
    expect(() => listOrder("last_payment", "asc")).not.toThrow();
    expect(() => listOrder("1; DROP TABLE debtors", "asc")).not.toThrow();
  });
});
