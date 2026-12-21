/**
 * Shop profile settings: country (phone format), accepted payment methods, receipt logo and footer,
 * and the payment details shown to debtors on their public page. Pure and client-safe.
 */

export const COUNTRY_SETTING_KEY = "country";
export const PAYMENT_METHODS_SETTING_KEY = "payment_methods";
export const RECEIPT_FOOTER_SETTING_KEY = "receipt_footer";
export const RECEIPT_LOGO_SETTING_KEY = "receipt_logo";
export const PAYMENT_DETAILS_SETTING_KEY = "payment_details";
export const PAYMENT_LINK_SETTING_KEY = "payment_link";
export const SHOP_PHONE_SETTING_KEY = "shop_phone";

export const SHOP_PROFILE_KEYS = [
  COUNTRY_SETTING_KEY,
  PAYMENT_METHODS_SETTING_KEY,
  RECEIPT_FOOTER_SETTING_KEY,
  RECEIPT_LOGO_SETTING_KEY,
  PAYMENT_DETAILS_SETTING_KEY,
  PAYMENT_LINK_SETTING_KEY,
  SHOP_PHONE_SETTING_KEY,
] as const;

export const RECEIPT_FOOTER_MAX = 200;
export const PAYMENT_DETAILS_MAX = 300;
/** Logo is kept as a data URL in settings; ~150 KB of base64 is plenty for a receipt logo. */
export const RECEIPT_LOGO_MAX_CHARS = 200_000;

/** Calling code and the digit groups after it, e.g. UZ: +998 90 123 45 67. */
export const COUNTRIES = {
  UZ: { code: "998", groups: [2, 3, 2, 2], name: { uz: "O'zbekiston", ru: "Узбекистан" } },
  KZ: { code: "7", groups: [3, 3, 2, 2], name: { uz: "Qozog'iston", ru: "Казахстан" } },
  RU: { code: "7", groups: [3, 3, 2, 2], name: { uz: "Rossiya", ru: "Россия" } },
  KG: { code: "996", groups: [3, 3, 3], name: { uz: "Qirg'iziston", ru: "Кыргызстан" } },
  TJ: { code: "992", groups: [2, 3, 2, 2], name: { uz: "Tojikiston", ru: "Таджикистан" } },
} as const;
export type CountryCode = keyof typeof COUNTRIES;
export const COUNTRY_CODES = Object.keys(COUNTRIES) as CountryCode[];
export const DEFAULT_COUNTRY: CountryCode = "UZ";
export const isCountry = (value: unknown): value is CountryCode => typeof value === "string" && value in COUNTRIES;
export const parseCountry = (value: unknown): CountryCode => (isCountry(value) ? value : DEFAULT_COUNTRY);

/** Formats as the user types: "+998 90 123 45 67", "+7 701 123 45 67". */
export function formatPhone(input: string, country: CountryCode = DEFAULT_COUNTRY): string {
  const { code, groups } = COUNTRIES[country];
  const digits = input.replace(/\D/g, "");
  if (!digits) return "";
  const local = digits.startsWith(code) ? digits.slice(code.length) : digits;
  const max = groups.reduce((sum, n) => sum + n, 0);
  let rest = local.slice(0, max);
  let out = `+${code}`;
  for (const size of groups) {
    if (!rest) break;
    out += ` ${rest.slice(0, size)}`;
    rest = rest.slice(size);
  }
  return out;
}

/** Example number for placeholders. */
export function phonePlaceholder(country: CountryCode = DEFAULT_COUNTRY): string {
  const sample = { UZ: "901234567", KZ: "7011234567", RU: "9161234567", KG: "555123456", TJ: "901234567" }[country];
  return formatPhone(sample, country);
}

export const PAYMENT_METHODS = ["CASH", "CLICK", "CARD"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Stored as a comma list ("CASH,CARD"); an empty or unknown value means all methods. */
export function parsePaymentMethods(value: unknown): PaymentMethod[] {
  if (typeof value !== "string") return [...PAYMENT_METHODS];
  const picked = PAYMENT_METHODS.filter((method) => value.split(",").includes(method));
  return picked.length ? picked : [...PAYMENT_METHODS];
}

export function isValidPaymentMethods(value: unknown): boolean {
  if (typeof value !== "string" || !value) return false;
  const parts = value.split(",");
  return (
    parts.every((part) => (PAYMENT_METHODS as readonly string[]).includes(part)) && new Set(parts).size === parts.length
  );
}

export function isValidReceiptLogo(value: unknown): boolean {
  return (
    value === "" ||
    (typeof value === "string" &&
      value.length <= RECEIPT_LOGO_MAX_CHARS &&
      /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(value))
  );
}

/** Only https links, so a debtor never gets sent to a script or a plain-http page. */
export function isValidPaymentLink(value: unknown): boolean {
  if (value === "") return true;
  if (typeof value !== "string" || value.length > 300) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

/** Validation for each shop profile key; returns false for anything else. */
export function isValidShopProfileValue(key: string, value: unknown): boolean {
  switch (key) {
    case COUNTRY_SETTING_KEY:
      return isCountry(value);
    case PAYMENT_METHODS_SETTING_KEY:
      return isValidPaymentMethods(value);
    case RECEIPT_FOOTER_SETTING_KEY:
      return typeof value === "string" && value.length <= RECEIPT_FOOTER_MAX;
    case RECEIPT_LOGO_SETTING_KEY:
      return isValidReceiptLogo(value);
    case PAYMENT_DETAILS_SETTING_KEY:
      return typeof value === "string" && value.length <= PAYMENT_DETAILS_MAX;
    case PAYMENT_LINK_SETTING_KEY:
      return isValidPaymentLink(value);
    case SHOP_PHONE_SETTING_KEY:
      return typeof value === "string" && (value === "" || /^\+?[\d\s()-]{5,20}$/.test(value));
    default:
      return false;
  }
}

export type ShopProfile = {
  country: CountryCode;
  paymentMethods: PaymentMethod[];
  receiptFooter: string;
  receiptLogo: string;
  paymentDetails: string;
  paymentLink: string;
  shopPhone: string;
};

export function shopProfileFromRows(rows: { key: string; value: string }[]): ShopProfile {
  const value = (key: string) => rows.find((row) => row.key === key)?.value;
  return {
    country: parseCountry(value(COUNTRY_SETTING_KEY)),
    paymentMethods: parsePaymentMethods(value(PAYMENT_METHODS_SETTING_KEY)),
    receiptFooter: value(RECEIPT_FOOTER_SETTING_KEY) ?? "",
    receiptLogo: isValidReceiptLogo(value(RECEIPT_LOGO_SETTING_KEY) ?? "")
      ? (value(RECEIPT_LOGO_SETTING_KEY) ?? "")
      : "",
    paymentDetails: value(PAYMENT_DETAILS_SETTING_KEY) ?? "",
    paymentLink: isValidPaymentLink(value(PAYMENT_LINK_SETTING_KEY) ?? "")
      ? (value(PAYMENT_LINK_SETTING_KEY) ?? "")
      : "",
    shopPhone: value(SHOP_PHONE_SETTING_KEY) ?? "",
  };
}
