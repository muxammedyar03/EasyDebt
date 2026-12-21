import type { DebtorDomain } from "@/types/domain";
import { summarizePaymentDates } from "../compute-view";

const DAY = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(Date.now() - days * DAY);

type Debts = DebtorDomain["debts"];
type Payments = DebtorDomain["payments"];
const debts = (items: Array<{ amount: number; createdAt: Date; reversesId?: number }>) =>
  items.map((d, i) => ({ id: i + 1, ...d })) as unknown as Debts;
const payments = (items: Array<{ amount: number; createdAt: Date; reversesId?: number }>) =>
  items.map((p, i) => ({ id: i + 1, ...p })) as unknown as Payments;

describe("summarizePaymentDates", () => {
  it("returns the latest payment and a due date counted from the open cycle", () => {
    const res = summarizePaymentDates(
      debts([{ amount: 1000, createdAt: ago(100) }]),
      payments([
        { amount: 100, createdAt: ago(50) },
        { amount: 600, createdAt: ago(5) },
      ]),
      45,
    );
    expect(res.lastPayment?.amount).toBe(600);
    // 600 >= half of the balance, so counting restarts 5 days ago: due in 40 days.
    expect(Math.round((res.nextDueDate!.getTime() - Date.now()) / DAY)).toBe(40);
  });

  it("has no due date when nothing is owed and no last payment when nothing was paid", () => {
    const paidOff = summarizePaymentDates(
      debts([{ amount: 500, createdAt: ago(10) }]),
      payments([{ amount: 500, createdAt: ago(2) }]),
      45,
    );
    expect(paidOff.nextDueDate).toBeNull();
    expect(paidOff.lastPayment?.amount).toBe(500);

    const unpaid = summarizePaymentDates(debts([{ amount: 500, createdAt: ago(10) }]), payments([]), 45);
    expect(unpaid.lastPayment).toBeNull();
    expect(unpaid.nextDueDate).not.toBeNull();
  });
});
