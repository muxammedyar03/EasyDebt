import type { ReportRange } from "@/lib/report-query";

const DAY_MS = 24 * 60 * 60 * 1000;
const parse = (value: string) => new Date(`${value}T00:00:00Z`);
const format = (date: Date) => date.toISOString().slice(0, 10);
const shiftDays = (value: string, days: number) => format(new Date(parse(value).getTime() + days * DAY_MS));

/** Change in percent, or null when there is no earlier value to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

/**
 * Collection efficiency: how much of what could have been collected in the period was collected.
 * Collectable = debt at the start of the period + debt added during it.
 */
export function collectionEfficiency(opening: number, debtsAdded: number, paymentsReceived: number): number | null {
  const collectable = opening + debtsAdded;
  if (collectable <= 0) return null;
  return Math.round((paymentsReceived / collectable) * 1000) / 10;
}

/** The period right before this one: previous day, previous 7 days or previous calendar month. */
export function previousPeriod(range: ReportRange, from: string, to: string): { from: string; to: string } {
  if (range === "month") {
    const start = parse(from);
    const prevStart = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 1, 1));
    const prevEnd = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 0));
    return { from: format(prevStart), to: format(prevEnd) };
  }
  const length = Math.round((parse(to).getTime() - parse(from).getTime()) / DAY_MS) + 1;
  return { from: shiftDays(from, -length), to: shiftDays(from, -1) };
}

/** Last `days` days ending on `today`, and the same number of days before that. */
export function trailingPeriods(today: string, days: number) {
  const current = { from: shiftDays(today, -(days - 1)), to: today };
  const previous = { from: shiftDays(today, -(2 * days - 1)), to: shiftDays(today, -days) };
  return { current, previous };
}

export { shiftDays };
