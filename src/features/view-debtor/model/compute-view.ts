import { useMemo } from "react";
import type { DebtorDomain } from "@/types/domain";
import { calculatePaymentRating, computeOverdueCycle, withoutCancelledEntries } from "@/entities/debtor/model";
import type { LastPaymentSummary, TimelineEvent, ViewDebtorStats } from "./types";

/** Result of stats/rating/timeline computation – shared by sync (server) and hook (client after refetch) */
export type ViewDebtorComputed = {
  stats: ViewDebtorStats;
  rating: ReturnType<typeof calculatePaymentRating>;
  timeline: TimelineEvent[];
  firstDebtDate: Date;
  daysSinceFirstDebt: number;
  lastPayment: LastPaymentSummary | null;
  nextDueDate: Date | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Last real payment and the date the count reaches the overdue limit, from the shared cycle rule. */
export function summarizePaymentDates(
  debts: DebtorDomain["debts"],
  payments: DebtorDomain["payments"],
  overdueDays: number,
): { lastPayment: LastPaymentSummary | null; nextDueDate: Date | null } {
  const latest = withoutCancelledEntries(payments ?? [])
    .filter((p) => p.amount > 0)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  const cycle = computeOverdueCycle(debts ?? [], payments ?? []);
  return {
    lastPayment: latest ? { amount: latest.amount, date: new Date(latest.createdAt) } : null,
    nextDueDate: cycle.startedAt ? new Date(cycle.startedAt.getTime() + overdueDays * DAY_MS) : null,
  };
}

/**
 * Pure computation for debtor detail view (stats, rating, timeline).
 * Use on server to avoid running calculation on client for initial load (Task 1.3).
 */
export function computeViewValueSync(debtor: DebtorDomain, overdueDays: number): ViewDebtorComputed {
  const debts = debtor.debts ?? [];
  const payments = debtor.payments ?? [];
  const totalDebtAdded = debts.reduce((sum, d) => sum + d.amount, 0);
  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  const remaining = debtor.totalDebt ?? 0;
  const stats: ViewDebtorStats = { totalDebtAdded, totalPaid, remaining };
  const rating = calculatePaymentRating(debts, payments, overdueDays, stats.remaining);
  const firstDebtDate =
    debts.length === 0
      ? new Date()
      : debts.map((d) => new Date(d.createdAt)).sort((a, b) => a.getTime() - b.getTime())[0];
  // Days are counted from the shared cycle start, not from the very first debt ever recorded.
  const daysSinceFirstDebt = computeOverdueCycle(debts, payments).days;
  const debtEvents: TimelineEvent[] = debts.map((d) => ({
    id: `debt-${d.id}`,
    type: "DEBT" as const,
    amount: d.amount,
    title: "",
    subtitle: d.description ?? null,
    createdAt: new Date(d.createdAt),
  }));
  const paymentEvents: TimelineEvent[] = payments.map((p) => ({
    id: `payment-${p.id}`,
    type: "PAYMENT" as const,
    amount: p.amount,
    title: "",
    subtitle: p.paymentType ?? null,
    createdAt: new Date(p.createdAt),
  }));
  const timeline = [...debtEvents, ...paymentEvents].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return {
    stats,
    rating,
    timeline,
    firstDebtDate,
    daysSinceFirstDebt,
    ...summarizePaymentDates(debts, payments, overdueDays),
  };
}

export function useComputedViewValue(
  debtor: DebtorDomain | undefined,
  overdueDays: number,
): {
  stats: ViewDebtorStats;
  rating: ReturnType<typeof calculatePaymentRating>;
  timeline: TimelineEvent[];
  firstDebtDate: Date;
  daysSinceFirstDebt: number;
  lastPayment: LastPaymentSummary | null;
  nextDueDate: Date | null;
} {
  const debts = useMemo(() => debtor?.debts ?? [], [debtor?.debts]);
  const payments = useMemo(() => debtor?.payments ?? [], [debtor?.payments]);

  const stats = useMemo(() => {
    const totalDebtAdded = debts.reduce((sum, d) => sum + d.amount, 0);
    const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
    const remaining = debtor?.totalDebt ?? 0;
    return { totalDebtAdded, totalPaid, remaining };
  }, [debts, payments, debtor?.totalDebt]);

  const rating = useMemo(
    () => calculatePaymentRating(debts, payments, overdueDays, stats.remaining),
    [debts, payments, stats.remaining, overdueDays],
  );

  const firstDebtDate = useMemo(() => {
    if (debts.length === 0) return new Date();
    return debts.map((d) => new Date(d.createdAt)).sort((a, b) => a.getTime() - b.getTime())[0];
  }, [debts]);

  const daysSinceFirstDebt = useMemo(() => computeOverdueCycle(debts, payments).days, [debts, payments]);

  const timeline = useMemo(() => {
    const debtEvents: TimelineEvent[] = debts.map((d) => ({
      id: `debt-${d.id}`,
      type: "DEBT" as const,
      amount: d.amount,
      title: "",
      subtitle: d.description ?? null,
      createdAt: new Date(d.createdAt),
    }));
    const paymentEvents: TimelineEvent[] = payments.map((p) => ({
      id: `payment-${p.id}`,
      type: "PAYMENT" as const,
      amount: p.amount,
      title: "",
      subtitle: p.paymentType ?? null,
      createdAt: new Date(p.createdAt),
    }));
    return [...debtEvents, ...paymentEvents].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }, [debts, payments]);

  const { lastPayment, nextDueDate } = useMemo(
    () => summarizePaymentDates(debts, payments, overdueDays),
    [debts, payments, overdueDays],
  );

  return { stats, rating, timeline, firstDebtDate, daysSinceFirstDebt, lastPayment, nextDueDate };
}
