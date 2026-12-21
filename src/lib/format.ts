// Formatting helpers
// Phone: +998 XX XXX XX XX
export const formatUzPhone = (input: string): string => {
  const digits = input.replace(/\D/g, "");
  if (!digits) return "";
  let rest = digits;
  if (rest.startsWith("998")) {
    rest = rest.slice(3);
  }
  // Limit to 9 digits after country code
  rest = rest.slice(0, 9);
  const part1 = rest.slice(0, 2);
  const part2 = rest.slice(2, 5);
  const part3 = rest.slice(5, 7);
  const part4 = rest.slice(7, 9);
  let out = "+998";
  if (part1) out += ` ${part1}`;
  if (part2) out += ` ${part2}`;
  if (part3) out += ` ${part3}`;
  if (part4) out += ` ${part4}`;
  return out;
};

// Numbers: group by thousands using spaces (e.g., 1234567 -> "1 234 567")
export const formatNumber = (value: string): string => {
  const numbers = value.replace(/\D/g, "");
  return numbers.replace(/(\d)(?=(\d{3})+(?!\d))/g, "$1 ");
};

/**
 * Money input: groups thousands with spaces and keeps up to two decimals (kopecks).
 * Accepts "," or "." as the separator and always outputs ".", so `parseFloat(value.replace(/\s/g, ""))` works.
 */
export const formatAmountInput = (value: string): string => {
  const normalized = value.replace(",", ".").replace(/[^\d.]/g, "");
  const [intRaw = "", ...rest] = normalized.split(".");
  const intPart = intRaw.replace(/^0+(?=\d)/, "");
  if (rest.length === 0) return intPart.replace(/(\d)(?=(\d{3})+(?!\d))/g, "$1 ");
  const grouped = (intPart || "0").replace(/(\d)(?=(\d{3})+(?!\d))/g, "$1 ");
  return `${grouped}.${rest.join("").slice(0, 2)}`;
};

/** Full balance as input text, exact to the kopeck: 1234567.5 -> "1 234 567.5", 100 -> "100". */
export const balanceToAmountInput = (balance: number): string => {
  if (!Number.isFinite(balance) || balance <= 0) return "";
  const fixed = (Math.round(balance * 100) / 100).toFixed(2);
  const trimmed = fixed.endsWith(".00") ? fixed.slice(0, -3) : fixed.endsWith("0") ? fixed.slice(0, -1) : fixed;
  return formatAmountInput(trimmed);
};

export function formatCurrency(
  amount: number,
  opts?: {
    currency?: string;
    locale?: string;
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
    noDecimals?: boolean;
  },
) {
  const { currency = "USD", locale = "en-US", minimumFractionDigits, maximumFractionDigits, noDecimals } = opts ?? {};

  const formatOptions: Intl.NumberFormatOptions = {
    style: "currency",
    currency,
    minimumFractionDigits: noDecimals ? 0 : minimumFractionDigits,
    maximumFractionDigits: noDecimals ? 0 : maximumFractionDigits,
  };

  return new Intl.NumberFormat(locale, formatOptions).format(amount);
}

export function formatDateUz(dateInput: Date | string, withTime: boolean = false): string {
  // Convert string to Date if needed
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;

  // Check if the date is valid
  if (isNaN(date.getTime())) {
    console.error("Invalid date:", dateInput);
    return "--/--/----";
  }

  const oylar = [
    "yanvar",
    "fevral",
    "mart",
    "aprel",
    "may",
    "iyun",
    "iyul",
    "avgust",
    "sentyabr",
    "oktyabr",
    "noyabr",
    "dekabr",
  ];

  const kun = date.getDate();
  const oy = oylar[date.getMonth()];
  const yil = date.getFullYear();

  return `${kun}-${oy}/${yil}${
    withTime
      ? " | " +
        date.toLocaleTimeString("uz-UZ", {
          hour: "2-digit",
          minute: "2-digit",
        })
      : ""
  }`;
}

export function formatCurrencyUzs(amount: number) {
  // Locale-agnostic grouping so SSR (Node ICU) and client (browser) match.
  const rounded = Math.round(Number(amount) || 0);
  const grouped = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${rounded < 0 ? "-" : ""}${grouped} so'm`;
}

export function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("uz-UZ", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}
