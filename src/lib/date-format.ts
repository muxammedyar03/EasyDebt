import { DEFAULT_TIME_ZONE } from "@/lib/shop-locale";

type DateInput = Date | string | number;

/**
 * Date formatting that renders the same on server and client.
 *
 * `toLocaleString("uz-UZ")` depends on the runtime's ICU data: Node prints
 * 26/12/2026 while the browser prints 2026-12-26, which causes hydration
 * mismatches. `en-GB` parts are stable in every runtime, so the pieces are
 * read from them and joined here as DD.MM.YYYY.
 */
function partsOf(value: DateInput, timeZone: string, withTime: boolean) {
  const options: Intl.DateTimeFormatOptions = {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } : {}),
  };
  const map: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat("en-GB", options).formatToParts(new Date(value))) {
    map[part.type] = part.value;
  }
  return map;
}

/** 26.12.2026 */
export function formatDayMonthYear(value: DateInput, timeZone: string = DEFAULT_TIME_ZONE): string {
  const p = partsOf(value, timeZone, false);
  return `${p.day}.${p.month}.${p.year}`;
}

/** 26.12.2026 16:22 */
export function formatDayMonthYearTime(value: DateInput, timeZone: string = DEFAULT_TIME_ZONE): string {
  const p = partsOf(value, timeZone, true);
  return `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}`;
}
