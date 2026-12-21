import { DEFAULT_TIME_ZONE } from "@/lib/shop-locale";

/**
 * Business dates are days in the shop's time zone, independent of the server's TZ.
 * Every helper takes an optional zone; omitting it keeps the original Asia/Tashkent behaviour.
 */
export const COMPANY_TIME_ZONE = DEFAULT_TIME_ZONE;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

function parts(date: Date, timeZone: string) {
  return Object.fromEntries(
    formatterFor(timeZone)
      .formatToParts(date)
      .map((part) => [part.type, Number(part.value)]),
  );
}

/** UTC midnight is a date label, not the instant at which the shop day starts. */
export function companyDay(date: Date = new Date(), timeZone: string = COMPANY_TIME_ZONE): Date {
  const p = parts(date, timeZone);
  return new Date(Date.UTC(p.year, p.month - 1, p.day));
}

export function parseCompanyDay(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

function midnight(label: Date, timeZone: string): number {
  const target = label.getTime();
  let candidate = target;
  for (let attempt = 0; attempt < 3; attempt++) {
    const p = parts(new Date(candidate), timeZone);
    const local = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    if (local === target) return candidate;
    candidate += target - local;
  }
  throw new Error("Cannot resolve company business day");
}

export function companyDayRange(date: Date, timeZone: string = COMPANY_TIME_ZONE): { gte: Date; lte: Date } {
  const label = companyDay(date, timeZone);
  const next = new Date(label);
  next.setUTCDate(next.getUTCDate() + 1);
  return { gte: new Date(midnight(label, timeZone)), lte: new Date(midnight(next, timeZone) - 1) };
}

/**
 * A Date whose server-local fields show the wall clock of `timeZone` at that instant,
 * so date-fns `format` prints the shop's local time whatever the server's own zone is.
 */
export function wallClockIn(date: Date, timeZone: string = COMPANY_TIME_ZONE): Date {
  const p = parts(date, timeZone);
  return new Date(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}
