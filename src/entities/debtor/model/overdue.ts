/**
 * Debtor entity – model: overdue calculation.
 * Single source of truth for overdue-related calculations.
 */
import { Prisma } from "@prisma/client";
import { computeOverdueCycle } from "./cycle";

export interface OverdueSettings {
  goodUntilDays: number;
  mediumUntilDays: number;
  minPaidPercent: number;
}

export interface OverdueStatus {
  status: "good" | "medium" | "bad";
  isOverdue: boolean;
  overdueDays: number;
  paidPercent: number;
  thresholdReachedAt?: Date;
  /** Date the day counter started from; null when nothing is owed. */
  startedAt?: Date | null;
}

export interface DebtWithPayments {
  amount: number;
  createdAt: Date;
  payments: Array<{
    amount: number;
    createdAt: Date;
    resetsRating?: boolean;
  }>;
}

export function calculateDebtOverdueStatus(debt: DebtWithPayments, settings: OverdueSettings): OverdueStatus {
  const debtCreatedAt = new Date(debt.createdAt);
  const totalPaid = debt.payments.reduce((sum, p) => sum + p.amount, 0);
  const paidPercent = debt.amount > 0 ? totalPaid / debt.amount : 0;

  if (paidPercent >= settings.minPaidPercent) {
    let thresholdReachedAt = debtCreatedAt;
    let accumulatedPayment = 0;
    const sortedPayments = [...debt.payments].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );

    for (const payment of sortedPayments) {
      accumulatedPayment += payment.amount;
      if (accumulatedPayment >= debt.amount * settings.minPaidPercent) {
        thresholdReachedAt = new Date(payment.createdAt);
        break;
      }
    }

    const overdueDays = Math.floor((thresholdReachedAt.getTime() - debtCreatedAt.getTime()) / (1000 * 60 * 60 * 24));

    return {
      status: "good",
      isOverdue: false,
      overdueDays,
      paidPercent,
      thresholdReachedAt,
    };
  }

  const now = new Date();
  const overdueDays = Math.floor((now.getTime() - debtCreatedAt.getTime()) / (1000 * 60 * 60 * 24));

  let status: "good" | "medium" | "bad";
  let isOverdue: boolean;

  if (overdueDays <= settings.goodUntilDays) {
    status = "good";
    isOverdue = false;
  } else if (overdueDays <= settings.mediumUntilDays) {
    status = "medium";
    isOverdue = false;
  } else {
    status = "bad";
    isOverdue = true;
  }

  return {
    status,
    isOverdue,
    overdueDays,
    paidPercent,
  };
}

export function parseOverdueSettings(settingsRecord: Record<string, string>): OverdueSettings {
  return {
    goodUntilDays: settingsRecord.good_until_days ? parseInt(settingsRecord.good_until_days, 10) : 30,
    mediumUntilDays: settingsRecord.medium_until_days ? parseInt(settingsRecord.medium_until_days, 10) : 45,
    minPaidPercent: settingsRecord.min_paid_percent ? parseFloat(settingsRecord.min_paid_percent) : 0.5,
  };
}

export function getDefaultOverdueSettings(): OverdueSettings {
  return {
    goodUntilDays: 30,
    mediumUntilDays: 45,
    minPaidPercent: 0.5,
  };
}

export function computeDebtorOverdueStatus(
  debts: Array<{ amount: number; createdAt: Date }> = [],
  payments: Array<{ amount: number; createdAt: Date; resetsRating?: boolean }> = [],
  settings: OverdueSettings,
): OverdueStatus {
  if (debts.length === 0) {
    return {
      status: "good",
      isOverdue: false,
      overdueDays: 0,
      paidPercent: 1,
      startedAt: null,
    };
  }

  const debtsWithPayments: DebtWithPayments[] = debts.map((debt, index) => ({
    amount: debt.amount,
    createdAt: debt.createdAt,
    // Ledger payments are debtor-wide. Keep each event once when adapting the old API.
    payments: index === 0 ? payments : [],
  }));

  return calculateDebtorOverdueStatus(debtsWithPayments, settings);
}

export function calculateDebtorOverdueStatus(debts: DebtWithPayments[], settings: OverdueSettings): OverdueStatus {
  if (debts.length === 0) {
    return {
      status: "good",
      isOverdue: false,
      overdueDays: 0,
      paidPercent: 1,
      startedAt: null,
    };
  }

  const totalDebt = debts.reduce((sum, d) => sum.plus(d.amount), new Prisma.Decimal(0));
  const totalPaid = debts.reduce(
    (sum, d) => d.payments.reduce((paid, p) => paid.plus(p.amount), sum),
    new Prisma.Decimal(0),
  );
  const aggregatePaidPercent = totalDebt.gt(0) ? Math.min(1, totalPaid.div(totalDebt).toNumber()) : 0;

  // The day counter comes from the shared cycle rule, so every screen counts from the same date.
  const cycle = computeOverdueCycle(
    debts.map((d) => ({ amount: d.amount, createdAt: d.createdAt })),
    debts.flatMap((d) => d.payments),
    { minPaidPercent: settings.minPaidPercent },
  );

  if (cycle.balance <= 0 || !cycle.startedAt) {
    return {
      status: "good",
      isOverdue: false,
      overdueDays: 0,
      paidPercent: aggregatePaidPercent,
      startedAt: null,
    };
  }

  const overdueDays = cycle.days;
  let status: "good" | "medium" | "bad";
  let isOverdue: boolean;

  if (overdueDays <= settings.goodUntilDays) {
    status = "good";
    isOverdue = false;
  } else if (overdueDays <= settings.mediumUntilDays) {
    status = "medium";
    isOverdue = false;
  } else {
    status = "bad";
    isOverdue = true;
  }

  return {
    status,
    isOverdue,
    overdueDays,
    paidPercent: aggregatePaidPercent,
    startedAt: cycle.startedAt,
  };
}
