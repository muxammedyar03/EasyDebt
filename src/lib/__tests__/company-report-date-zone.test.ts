import { companyDay, companyDayRange, wallClockIn } from "../company-report-date";

describe("shop time zone", () => {
  // 2026-06-01 20:30 UTC is already June 2 in Tashkent (+5) and Almaty (+5) but still June 1 in Moscow (+3).
  const instant = new Date("2026-06-01T20:30:00Z");

  it("picks the business day in the given zone", () => {
    expect(companyDay(instant, "Asia/Tashkent").toISOString().slice(0, 10)).toBe("2026-06-02");
    expect(companyDay(instant, "Europe/Moscow").toISOString().slice(0, 10)).toBe("2026-06-01");
    expect(companyDay(instant).toISOString().slice(0, 10)).toBe("2026-06-02");
  });

  it("starts the day at that zone's midnight", () => {
    expect(companyDayRange(instant, "Europe/Moscow").gte.toISOString()).toBe("2026-05-31T21:00:00.000Z");
    expect(companyDayRange(instant, "Asia/Tashkent").gte.toISOString()).toBe("2026-06-01T19:00:00.000Z");
  });

  it("shows wall-clock time of the zone", () => {
    const local = wallClockIn(new Date("2026-01-01T00:00:00Z"), "Asia/Tashkent");
    expect([local.getFullYear(), local.getMonth(), local.getDate(), local.getHours()]).toEqual([2026, 0, 1, 5]);
  });
});
