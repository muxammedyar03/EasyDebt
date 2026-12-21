/** Per-shop money and time settings. Pure and client-safe (no database access). */

export const CURRENCY_SETTING_KEY = "currency";
export const TIME_ZONE_SETTING_KEY = "time_zone";

export const DEFAULT_CURRENCY = "UZS";
export const DEFAULT_TIME_ZONE = "Asia/Tashkent";

/** Currencies a shop can pick. `label` is what is printed after the amount. */
export const CURRENCIES = {
  UZS: { label: "so'm", name: { uz: "O'zbek so'mi", ru: "Узбекский сум" } },
  KZT: { label: "₸", name: { uz: "Qozoq tengesi", ru: "Казахстанский тенге" } },
  RUB: { label: "₽", name: { uz: "Rossiya rubli", ru: "Российский рубль" } },
  KGS: { label: "сом", name: { uz: "Qirg'iz somi", ru: "Киргизский сом" } },
  TJS: { label: "SM", name: { uz: "Tojik somonisi", ru: "Таджикский сомони" } },
  USD: { label: "$", name: { uz: "AQSh dollari", ru: "Доллар США" } },
  EUR: { label: "€", name: { uz: "Yevro", ru: "Евро" } },
} as const;
export type CurrencyCode = keyof typeof CURRENCIES;
export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];

export function parseCurrency(value: unknown): CurrencyCode {
  return typeof value === "string" && value in CURRENCIES ? (value as CurrencyCode) : DEFAULT_CURRENCY;
}
export const isCurrency = (value: unknown): value is CurrencyCode => typeof value === "string" && value in CURRENCIES;

/** Time zones offered in settings (UTC offsets shown in the UI come from Intl, not from this list). */
export const TIME_ZONES = [
  "Asia/Tashkent",
  "Asia/Almaty",
  "Asia/Aqtobe",
  "Asia/Bishkek",
  "Asia/Dushanbe",
  "Asia/Ashgabat",
  "Asia/Baku",
  "Europe/Moscow",
  "Europe/Istanbul",
  "Europe/Kiev",
  "UTC",
] as const;

function isValidZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

export const isTimeZone = (value: unknown): value is string =>
  typeof value === "string" && (TIME_ZONES as readonly string[]).includes(value) && isValidZone(value);

export function parseTimeZone(value: unknown): string {
  return isTimeZone(value) ? value : DEFAULT_TIME_ZONE;
}

/** "+05:00" style offset of a zone right now, for the settings list. */
export function timeZoneOffsetLabel(zone: string, at: Date = new Date()): string {
  const part = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value;
  const offset = part?.replace("GMT", "") ?? "";
  return offset === "" ? "+00:00" : offset;
}

/**
 * Amount with grouped thousands and the currency label. Whole amounts have no decimals; amounts with
 * kopecks keep exactly two. Grouping is locale-free so server and browser render the same text.
 */
export function formatMoney(amount: number, currency: CurrencyCode = DEFAULT_CURRENCY): string {
  const cents = Math.round((Number(amount) || 0) * 100);
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fraction = abs % 100;
  const decimals = fraction === 0 ? "" : `.${String(fraction).padStart(2, "0")}`;
  const { label } = CURRENCIES[currency];
  const symbolFirst = currency === "USD" || currency === "EUR";
  return symbolFirst ? `${sign}${label}${whole}${decimals}` : `${sign}${whole}${decimals} ${label}`;
}
