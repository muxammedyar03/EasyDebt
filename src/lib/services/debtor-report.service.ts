/**
 * SERVICE - Debtor debt history and period comparison (reports page).
 *
 * Totals for any day are exact: they come from the ledger (net of reversal rows) unless a snapshot
 * recorded on that day exists, which then wins so deleted debtors do not rewrite the past.
 */

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { COMPANY_TIME_ZONE, companyDay, companyDayRange, parseCompanyDay } from "@/lib/company-report-date";
import { collectionEfficiency, percentChange } from "@/lib/reports/debt-comparison";
import { backfillDebtorSnapshotsSql } from "./debtor-snapshot-history";

export type DebtPeriod = {
  from: string;
  to: string;
  opening: number;
  closing: number;
  debtsAdded: number;
  debtsCount: number;
  paymentsReceived: number;
  paymentsCount: number;
  efficiency: number | null;
};

export type DebtPeriodComparison = {
  current: DebtPeriod;
  previous: DebtPeriod;
  closingChange: number | null;
  debtsAddedChange: number | null;
  paymentsChange: number | null;
  /** Percentage points, not percent. */
  efficiencyDelta: number | null;
};

const num = (value: Prisma.Decimal | null | undefined) => (value ? value.toNumber() : 0);
const labelOf = (value: string) => {
  const day = parseCompanyDay(value);
  if (!day) throw new Error("Invalid report date");
  return day;
};

export class DebtorReportService {
  /** Net ledger total up to the end of the business day. */
  private async ledgerOutstanding(
    clientId: number,
    day: Date,
    timeZone?: string,
    tx: Prisma.TransactionClient | typeof prisma = prisma,
  ) {
    const until = companyDayRange(day, timeZone).lte;
    const [debts, payments] = await Promise.all([
      tx.debt.aggregate({ where: { client_id: clientId, created_at: { lte: until } }, _sum: { amount: true } }),
      tx.payment.aggregate({ where: { client_id: clientId, created_at: { lte: until } }, _sum: { amount: true } }),
    ]);
    return new Prisma.Decimal(debts._sum.amount ?? 0).minus(payments._sum.amount ?? 0).toNumber();
  }

  /** Total debt of all debtors at the end of `day` (a YYYY-MM-DD business date). */
  async outstandingOn(clientId: number, dayValue: string, timeZone?: string): Promise<number> {
    const day = labelOf(dayValue);
    if (day.getTime() < companyDay(new Date(), timeZone).getTime()) {
      const row = await prisma.debtorDailySnapshot.findUnique({
        where: { client_id_date: { client_id: clientId, date: day } },
        select: { total_outstanding_debt: true },
      });
      if (row) return row.total_outstanding_debt.toNumber();
    }
    return this.ledgerOutstanding(clientId, day, timeZone);
  }

  /** Debts and payments created in the period that were not cancelled. */
  private async activity(clientId: number, from: string, to: string, timeZone?: string) {
    const created_at = {
      gte: companyDayRange(labelOf(from), timeZone).gte,
      lte: companyDayRange(labelOf(to), timeZone).lte,
    };
    const [debts, payments] = await Promise.all([
      prisma.debt.aggregate({
        where: { client_id: clientId, created_at, reverses_debt_id: null, reversals: { none: {} } },
        _sum: { amount: true },
        _count: true,
      }),
      prisma.payment.aggregate({
        where: { client_id: clientId, created_at, reverses_payment_id: null, reversals: { none: {} } },
        _sum: { amount: true },
        _count: true,
      }),
    ]);
    return {
      debtsAdded: num(debts._sum.amount),
      debtsCount: debts._count,
      paymentsReceived: num(payments._sum.amount),
      paymentsCount: payments._count,
    };
  }

  async getPeriod(clientId: number, from: string, to: string, timeZone?: string): Promise<DebtPeriod> {
    const dayBefore = new Date(labelOf(from).getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const [opening, closing, activity] = await Promise.all([
      this.outstandingOn(clientId, dayBefore, timeZone),
      this.outstandingOn(clientId, to, timeZone),
      this.activity(clientId, from, to, timeZone),
    ]);
    return {
      from,
      to,
      opening,
      closing,
      ...activity,
      efficiency: collectionEfficiency(opening, activity.debtsAdded, activity.paymentsReceived),
    };
  }

  async compare(
    clientId: number,
    current: { from: string; to: string },
    previous: { from: string; to: string },
    timeZone?: string,
  ): Promise<DebtPeriodComparison> {
    const [cur, prev] = await Promise.all([
      this.getPeriod(clientId, current.from, current.to, timeZone),
      this.getPeriod(clientId, previous.from, previous.to, timeZone),
    ]);
    return {
      current: cur,
      previous: prev,
      closingChange: percentChange(cur.closing, prev.closing),
      debtsAddedChange: percentChange(cur.debtsAdded, prev.debtsAdded),
      paymentsChange: percentChange(cur.paymentsReceived, prev.paymentsReceived),
      efficiencyDelta:
        cur.efficiency !== null && prev.efficiency !== null
          ? Math.round((cur.efficiency - prev.efficiency) * 10) / 10
          : null,
    };
  }

  /**
   * Daily job: fill missing past days once, then write today with exact live numbers.
   * Safe to run any number of times.
   */
  async refreshSnapshots(clientId: number, now: Date = new Date(), timeZone?: string): Promise<void> {
    const zone = timeZone ?? COMPANY_TIME_ZONE;
    const today = companyDay(now, zone);
    const todayValue = today.toISOString().slice(0, 10);
    await prisma.$executeRawUnsafe(backfillDebtorSnapshotsSql, clientId, todayValue, zone);
    const [closing, activity] = await Promise.all([
      this.ledgerOutstanding(clientId, today, zone),
      this.activity(clientId, todayValue, todayValue, zone),
    ]);
    const data = {
      total_outstanding_debt: new Prisma.Decimal(closing),
      debts_sum: new Prisma.Decimal(activity.debtsAdded),
      debts_count: activity.debtsCount,
      payments_sum: new Prisma.Decimal(activity.paymentsReceived),
      payments_count: activity.paymentsCount,
    };
    await prisma.debtorDailySnapshot.upsert({
      where: { client_id_date: { client_id: clientId, date: today } },
      create: { client_id: clientId, date: today, ...data },
      update: data,
    });
  }
}

export const debtorReportService = new DebtorReportService();
