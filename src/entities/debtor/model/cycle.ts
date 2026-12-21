/**
 * Debtor entity – model: overdue cycle.
 *
 * Single source of truth for "since when are the days counted". It has no Prisma import,
 * so the server, the browser and the offline code can all use the same rule.
 *
 * Rules:
 * - Cancelled entries (an entry and its reversal) are ignored.
 * - A payment of at least `minPaidPercent` of the current balance, or a payment marked
 *   "resets rating", restarts the count from that payment's date.
 * - When the balance is zero (or below) there is nothing to count: days are 0 and there is no start date.
 * - Without such a payment the count starts from the first debt of the current open balance,
 *   not from the first debt ever recorded.
 */

export type CycleEntry = {
  id?: number;
  amount: number;
  createdAt: Date | string;
  resetsRating?: boolean;
  /** Id of the entry this one cancels (set on reversal rows only). */
  reversesId?: number | null;
};

export type OverdueCycle = {
  /** Remaining balance after all active entries. */
  balance: number;
  /** Date the day counter started from; null when nothing is owed. */
  startedAt: Date | null;
  /** Whole days between `startedAt` and now; 0 when nothing is owed. */
  days: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const toCents = (value: number) => Math.round(value * 100);

/** Drops cancelled pairs: an entry that was reversed, and the reversal row itself. */
export function withoutCancelledEntries<T extends { id?: number; reversesId?: number | null }>(rows: T[]): T[] {
  const reversed = new Set(rows.map((row) => row.reversesId).filter((id): id is number => id != null));
  return rows.filter((row) => row.reversesId == null && !(row.id != null && reversed.has(row.id)));
}

export function computeOverdueCycle(
  debts: CycleEntry[],
  payments: CycleEntry[],
  options?: { minPaidPercent?: number; now?: Date },
): OverdueCycle {
  const minPaidPercent = options?.minPaidPercent ?? 0.5;
  const now = options?.now ?? new Date();

  const events = [
    ...withoutCancelledEntries(debts).map((entry) => ({ kind: "debt" as const, entry })),
    ...withoutCancelledEntries(payments).map((entry) => ({ kind: "payment" as const, entry })),
  ]
    .map((event) => ({ ...event, time: new Date(event.entry.createdAt).getTime() }))
    // A debt written at the same moment as a payment counts first.
    .sort((a, b) => a.time - b.time || (a.kind === b.kind ? 0 : a.kind === "debt" ? -1 : 1));

  let balance = 0;
  let resetAt: number | null = null;
  let openSince: number | null = null;

  for (const event of events) {
    const cents = toCents(event.entry.amount);
    if (event.kind === "debt") {
      if (balance <= 0) openSince = event.time;
      balance += cents;
      continue;
    }
    const resets = Boolean(event.entry.resetsRating);
    if ((balance > 0 && cents >= balance * minPaidPercent) || resets) resetAt = event.time;
    balance -= cents;
    if (balance <= 0) openSince = null;
  }

  if (balance <= 0) return { balance: balance / 100, startedAt: null, days: 0 };

  // The latest reset wins, even when it was the payment that closed the previous balance.
  const start = resetAt ?? openSince ?? events[0]?.time;
  if (start == null) return { balance: balance / 100, startedAt: null, days: 0 };
  return {
    balance: balance / 100,
    startedAt: new Date(start),
    days: Math.max(0, Math.floor((now.getTime() - start) / DAY_MS)),
  };
}
