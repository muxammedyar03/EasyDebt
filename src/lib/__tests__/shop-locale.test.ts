import {
  CURRENCY_CODES,
  DEFAULT_CURRENCY,
  DEFAULT_TIME_ZONE,
  formatMoney,
  isTimeZone,
  parseCurrency,
  parseTimeZone,
  timeZoneOffsetLabel,
} from "../shop-locale";

describe("formatMoney", () => {
  it("groups thousands and appends the label", () => {
    expect(formatMoney(1234567, "UZS")).toBe("1,234,567 so'm");
    expect(formatMoney(2500, "KZT")).toBe("2,500 ₸");
    expect(formatMoney(99, "RUB")).toBe("99 ₽");
  });
  it("puts dollar and euro signs first", () => {
    expect(formatMoney(1500, "USD")).toBe("$1,500");
    expect(formatMoney(-20, "EUR")).toBe("-€20");
  });
  it("keeps kopecks only when there are some", () => {
    expect(formatMoney(10.5, "KZT")).toBe("10.50 ₸");
    expect(formatMoney(1000.07, "RUB")).toBe("1,000.07 ₽");
    expect(formatMoney(100.0, "RUB")).toBe("100 ₽");
  });
  it("handles zero, negatives and junk", () => {
    expect(formatMoney(0)).toBe("0 so'm");
    expect(formatMoney(-1500)).toBe("-1,500 so'm");
    expect(formatMoney(Number.NaN)).toBe("0 so'm");
  });
});

describe("parsing", () => {
  it("falls back to the defaults for unknown values", () => {
    expect(parseCurrency("XXX")).toBe(DEFAULT_CURRENCY);
    expect(parseCurrency(undefined)).toBe(DEFAULT_CURRENCY);
    expect(parseCurrency("KZT")).toBe("KZT");
    expect(parseTimeZone("Mars/Base")).toBe(DEFAULT_TIME_ZONE);
    expect(parseTimeZone("Asia/Almaty")).toBe("Asia/Almaty");
    expect(CURRENCY_CODES).toContain("RUB");
  });
  it("only accepts listed, valid time zones", () => {
    expect(isTimeZone("Europe/Moscow")).toBe(true);
    expect(isTimeZone("America/New_York")).toBe(false);
    expect(isTimeZone(5)).toBe(false);
  });
  it("shows the offset", () => {
    expect(timeZoneOffsetLabel("Asia/Tashkent", new Date("2026-12-21T00:00:00Z"))).toBe("+05:00");
    expect(timeZoneOffsetLabel("UTC", new Date("2026-12-21T00:00:00Z"))).toBe("+00:00");
  });
});
