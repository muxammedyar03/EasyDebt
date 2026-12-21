import { refreshDebtorStatus } from "../refresh-debtor-status";

const DAY = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(Date.now() - days * DAY);
const money = (value: number) => ({ toNumber: () => value });

function fakeTx(debts: unknown[], payments: unknown[]) {
  const update = jest.fn().mockImplementation(async ({ data }) => data);
  const tx = {
    debtor: { findFirstOrThrow: jest.fn().mockResolvedValue({ debts, payments }), update },
    settings: { findUnique: jest.fn().mockResolvedValue({ value: "45" }) },
  };
  return { tx, update };
}

describe("refreshDebtorStatus", () => {
  it("counts from the payment that cleared the old balance after a new debt is added", async () => {
    const { tx, update } = fakeTx(
      [
        { id: 1, amount: money(1000), created_at: ago(160), reverses_debt_id: null },
        { id: 2, amount: money(500), created_at: ago(0), reverses_debt_id: null },
      ],
      [{ id: 1, amount: money(1000), created_at: ago(5), reverses_payment_id: null, resets_rating: false }],
    );

    await refreshDebtorStatus(tx as never, 7, 3);

    const data = update.mock.calls[0][0].data;
    expect(data.is_overdue).toBe(false);
    expect(Math.round((Date.now() - data.overdue_since.getTime()) / DAY)).toBe(5);
    expect(update.mock.calls[0][0].where).toEqual({ id: 3, client_id: 7 });
  });

  it("clears the start date when nothing is owed", async () => {
    const { tx, update } = fakeTx(
      [{ id: 1, amount: money(1000), created_at: ago(60), reverses_debt_id: null }],
      [{ id: 1, amount: money(1000), created_at: ago(2), reverses_payment_id: null, resets_rating: false }],
    );

    await refreshDebtorStatus(tx as never, 7, 3);

    expect(update.mock.calls[0][0].data).toMatchObject({ is_overdue: false, overdue_since: null });
  });

  it("marks a long unpaid balance as overdue and keeps the first open debt as the start", async () => {
    const { tx, update } = fakeTx([{ id: 1, amount: money(1000), created_at: ago(80), reverses_debt_id: null }], []);

    await refreshDebtorStatus(tx as never, 7, 3);

    const data = update.mock.calls[0][0].data;
    expect(data.is_overdue).toBe(true);
    expect(Math.round((Date.now() - data.overdue_since.getTime()) / DAY)).toBe(80);
  });
});
