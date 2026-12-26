import { formatDayMonthYear, formatDayMonthYearTime } from "@/lib/date-format";

describe("date-format", () => {
  it("formats day.month.year independent of ICU locale data", () => {
    expect(formatDayMonthYear("2026-12-26T00:00:00Z", "UTC")).toBe("26.12.2026");
  });

  it("formats date and time in the given zone (Asia/Tashkent is UTC+5)", () => {
    expect(formatDayMonthYearTime("2026-12-26T11:22:00Z")).toBe("26.12.2026 16:22");
  });

  it("uses 24-hour time at midnight", () => {
    expect(formatDayMonthYearTime("2026-01-02T19:05:00Z")).toBe("03.01.2026 00:05");
  });
});
