import { parseDebtorListParams } from "../list-params";

describe("parseDebtorListParams", () => {
  it("uses safe defaults", () => {
    const q = parseDebtorListParams({}, 1000);
    expect(q.sortBy).toBe("created_at");
    expect(q.sortOrder).toBe("desc");
    expect(q.filters.minDebt).toBeUndefined();
    expect(q.filters.overdueBucket).toBeUndefined();
  });

  it("ignores unknown values", () => {
    const q = parseDebtorListParams(
      { sortBy: "id; DROP TABLE", bucket: "5", lastPayment: "x", quick: "?", minDebt: "-5", phone: "maybe" },
      1000,
    );
    expect(q.sortBy).toBe("created_at");
    expect(q.filters).toMatchObject({ overdueBucket: undefined, lastPayment: undefined, minDebt: undefined });
    expect(q.filters.hasPhone).toBeUndefined();
  });

  it("maps quick filters to debt ranges relative to the limit", () => {
    expect(parseDebtorListParams({ quick: "big" }, 1000).filters.minDebt).toBe(1000);
    const small = parseDebtorListParams({ quick: "small" }, 1000).filters;
    expect([small.minDebt, small.maxDebt]).toEqual([1, 200]);
    expect(parseDebtorListParams({ quick: "overdue" }, 1000).filters.isOverdue).toBeUndefined();
    expect(parseDebtorListParams({ quick: "week" }, 1000).filters.activeThisWeek).toBe(true);
  });

  it("combines tab, quick filter and manual range by narrowing", () => {
    const f = parseDebtorListParams({ status: "qarzdor", minDebt: "50", maxDebt: "5000" }, 1000).filters;
    expect([f.minDebt, f.maxDebt]).toEqual([50, 999]);
    const g = parseDebtorListParams({ status: "limitdan_oshgan", quick: "big", minDebt: "2 500" }, 1000).filters;
    expect(g.minDebt).toBe(2500);
  });

  it("reads paid, phone and sort options", () => {
    const q = parseDebtorListParams(
      {
        status: "tolangan",
        phone: "no",
        lastPayment: "never",
        bucket: "90+",
        sortBy: "overdue_days",
        sortOrder: "asc",
      },
      1000,
    );
    expect(q.filters).toMatchObject({
      status: "paid_off",
      hasPhone: false,
      lastPayment: "never",
      overdueBucket: "90+",
    });
    expect([q.sortBy, q.sortOrder]).toEqual(["overdue_days", "asc"]);
  });
});
