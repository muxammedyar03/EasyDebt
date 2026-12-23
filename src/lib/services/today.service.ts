import { companyDay, companyDayRange } from "@/lib/company-report-date";
import { prisma } from "@/lib/prisma";
import { settingsRepository } from "@/entities/settings/api";

/** Why a debtor is on today's list. A debtor can have several reasons. */
export type TodayReason = "reminder" | "dueToday" | "overdueToday" | "nearLimit";

export type TodayItem = {
  debtorId: number;
  externalId: string;
  name: string;
  phone: string | null;
  totalDebt: number;
  reasons: TodayReason[];
  /** Reminder note or the earliest reminder time, when the reason is a reminder. */
  reminderAt: Date | null;
  reminderNote: string | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;
/** "Close to the limit" means at least this share of it is used. */
export const NEAR_LIMIT_SHARE = 0.9;

/**
 * What the shop should act on today: reminders that are due, debts whose promised day is today,
 * debtors who cross the overdue line today, and debtors close to their limit.
 * Everything is scoped to the one shop.
 */
export async function getTodayItems(clientId: number, limit = 8): Promise<{ items: TodayItem[]; total: number }> {
  const [timeZone, overdueDays, shopLimit] = await Promise.all([
    settingsRepository.getTimeZone(clientId),
    settingsRepository.getOverdueDays(clientId),
    settingsRepository.getDebtLimit(clientId),
  ]);
  const today = companyDayRange(new Date(), timeZone);
  // The shop's calendar day as a UTC-midnight label, matching how due_date (DATE) is stored.
  const todayLabel = companyDay(new Date(), timeZone);
  // overdue_since in this window means the counter passes the overdue line during today.
  const crossStart = new Date(today.gte.getTime() - (overdueDays + 1) * DAY_MS);
  const crossEnd = new Date(today.lte.getTime() - (overdueDays + 1) * DAY_MS);

  const [reminders, dueToday, crossing, nearLimit] = await Promise.all([
    prisma.paymentReminder.findMany({
      where: { client_id: clientId, status: { in: ["PENDING", "NOTIFIED"] }, reminder_at: { lte: today.lte } },
      orderBy: { reminder_at: "asc" },
      select: { debtor_id: true, reminder_at: true, note: true },
      take: 50,
    }),
    prisma.debt.findMany({
      where: {
        client_id: clientId,
        due_date: todayLabel,
        reverses_debt_id: null,
        reversals: { none: {} },
        debtor: { total_debt: { gt: 0 } },
      },
      select: { debtor_id: true },
      take: 50,
    }),
    prisma.debtor.findMany({
      where: { client_id: clientId, total_debt: { gt: 0 }, overdue_since: { gte: crossStart, lte: crossEnd } },
      select: { id: true },
      take: 50,
    }),
    prisma.$queryRaw<Array<{ id: number }>>`
      SELECT id FROM debtors
      WHERE client_id = ${clientId} AND total_debt > 0
        AND total_debt >= COALESCE(debt_limit, ${shopLimit}) * ${NEAR_LIMIT_SHARE}
        AND total_debt <= COALESCE(debt_limit, ${shopLimit})
      ORDER BY total_debt DESC
      LIMIT 50`,
  ]);

  const reasons = new Map<number, Set<TodayReason>>();
  const add = (id: number, reason: TodayReason) => reasons.set(id, (reasons.get(id) ?? new Set()).add(reason));
  reminders.forEach((row) => add(row.debtor_id, "reminder"));
  dueToday.forEach((row) => add(row.debtor_id, "dueToday"));
  crossing.forEach((row) => add(row.id, "overdueToday"));
  nearLimit.forEach((row) => add(row.id, "nearLimit"));
  if (!reasons.size) return { items: [], total: 0 };

  const debtors = await prisma.debtor.findMany({
    where: { client_id: clientId, id: { in: [...reasons.keys()] } },
    select: { id: true, external_id: true, first_name: true, last_name: true, phone_number: true, total_debt: true },
  });
  const firstReminder = new Map<number, { at: Date; note: string | null }>();
  for (const row of reminders)
    if (!firstReminder.has(row.debtor_id)) firstReminder.set(row.debtor_id, { at: row.reminder_at, note: row.note });

  const order: TodayReason[] = ["reminder", "dueToday", "overdueToday", "nearLimit"];
  const items = debtors
    .map((debtor) => ({
      debtorId: debtor.id,
      externalId: debtor.external_id,
      name: `${debtor.first_name} ${debtor.last_name}`.trim(),
      phone: debtor.phone_number,
      totalDebt: debtor.total_debt.toNumber(),
      reasons: order.filter((reason) => reasons.get(debtor.id)?.has(reason)),
      reminderAt: firstReminder.get(debtor.id)?.at ?? null,
      reminderNote: firstReminder.get(debtor.id)?.note ?? null,
    }))
    // Most urgent reason first, then the bigger debt.
    .sort((a, b) => order.indexOf(a.reasons[0]) - order.indexOf(b.reasons[0]) || b.totalDebt - a.totalDebt);
  return { items: items.slice(0, limit), total: items.length };
}
