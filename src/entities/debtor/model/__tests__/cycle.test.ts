import { computeOverdueCycle, withoutCancelledEntries } from "../cycle";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2026-12-21T12:00:00Z");
const ago = (days: number) => new Date(now.getTime() - days * DAY);
const run = (debts: Parameters<typeof computeOverdueCycle>[0], payments: Parameters<typeof computeOverdueCycle>[1]) =>
  computeOverdueCycle(debts, payments, { now });

describe("computeOverdueCycle", () => {
  it("counts from the payment that closed the old balance, not from the first debt ever", () => {
    // 160 days old debt, paid in full 5 days ago, then a new debt today.
    const cycle = run(
      [
        { amount: 1000, createdAt: ago(160) },
        { amount: 500, createdAt: ago(0) },
      ],
      [{ amount: 1000, createdAt: ago(5) }],
    );
    expect(cycle.days).toBe(5);
    expect(cycle.balance).toBe(500);
    expect(cycle.startedAt?.getTime()).toBe(ago(5).getTime());
  });

  it("restarts the count after a payment of at least half of the balance", () => {
    const cycle = run([{ amount: 1000, createdAt: ago(100) }], [{ amount: 500, createdAt: ago(10) }]);
    expect(cycle.days).toBe(10);
  });

  it("keeps counting from the first open debt when payments are small", () => {
    const cycle = run([{ amount: 1000, createdAt: ago(40) }], [{ amount: 400, createdAt: ago(10) }]);
    expect(cycle.days).toBe(40);
  });

  it("restarts the count when a payment is marked as resetting the rating", () => {
    const cycle = run([{ amount: 1000, createdAt: ago(40) }], [{ amount: 100, createdAt: ago(3), resetsRating: true }]);
    expect(cycle.days).toBe(3);
  });

  it("has nothing to count when the balance is zero", () => {
    const cycle = run([{ amount: 1000, createdAt: ago(40) }], [{ amount: 1000, createdAt: ago(3) }]);
    expect(cycle).toEqual({ balance: 0, startedAt: null, days: 0 });
  });

  it("counts from the clearing payment when a new debt follows", () => {
    const cycle = run(
      [
        { amount: 1000, createdAt: ago(60) },
        { amount: 700, createdAt: ago(2) },
      ],
      [{ amount: 1000, createdAt: ago(20) }],
    );
    expect(cycle.days).toBe(20);
  });

  it("ignores a cancelled debt and its reversal", () => {
    const cycle = run(
      [
        { id: 1, amount: 1000, createdAt: ago(100) },
        { id: 2, amount: -1000, createdAt: ago(99), reversesId: 1 },
        { id: 3, amount: 300, createdAt: ago(4) },
      ],
      [],
    );
    expect(cycle.days).toBe(4);
    expect(cycle.balance).toBe(300);
  });

  it("ignores a cancelled reset payment", () => {
    const cycle = run(
      [{ id: 1, amount: 1000, createdAt: ago(50) }],
      [
        { id: 7, amount: 600, createdAt: ago(5) },
        { id: 8, amount: -600, createdAt: ago(4), reversesId: 7 },
      ],
    );
    expect(cycle.days).toBe(50);
  });

  it("puts a debt before a payment written at the same moment", () => {
    const cycle = run([{ amount: 1000, createdAt: ago(1) }], [{ amount: 1000, createdAt: ago(1) }]);
    expect(cycle.balance).toBe(0);
    expect(cycle.days).toBe(0);
  });
});

describe("withoutCancelledEntries", () => {
  it("keeps entries that were not cancelled", () => {
    const rows = [{ id: 1 }, { id: 2 }, { id: 3, reversesId: 2 }];
    expect(withoutCancelledEntries(rows)).toEqual([{ id: 1 }]);
  });
});
