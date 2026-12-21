import { collectionEfficiency, percentChange, previousPeriod, trailingPeriods } from "../debt-comparison";

describe("percentChange", () => {
  it("compares with the earlier value and rounds to one decimal", () => {
    expect(percentChange(525, 500)).toBe(5);
    expect(percentChange(80, 100)).toBe(-20);
    expect(percentChange(1, 3)).toBe(-66.7);
  });
  it("has no answer without an earlier value", () => {
    expect(percentChange(10, 0)).toBeNull();
    expect(percentChange(Number.NaN, 5)).toBeNull();
  });
});

describe("collectionEfficiency", () => {
  it("is payments over what could be collected", () => {
    expect(collectionEfficiency(800, 200, 250)).toBe(25);
    expect(collectionEfficiency(0, 100, 100)).toBe(100);
  });
  it("is empty when nothing was collectable", () => {
    expect(collectionEfficiency(0, 0, 0)).toBeNull();
  });
});

describe("previousPeriod", () => {
  it("takes the day, the 7 days or the calendar month before", () => {
    expect(previousPeriod("daily", "2026-12-21", "2026-12-21")).toEqual({ from: "2026-12-20", to: "2026-12-20" });
    expect(previousPeriod("week", "2026-12-15", "2026-12-21")).toEqual({ from: "2026-12-08", to: "2026-12-14" });
    expect(previousPeriod("month", "2026-03-01", "2026-03-31")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(previousPeriod("month", "2026-01-01", "2026-01-31")).toEqual({ from: "2025-12-01", to: "2025-12-31" });
  });
});

describe("trailingPeriods", () => {
  it("returns two back-to-back windows of the same length", () => {
    expect(trailingPeriods("2026-12-21", 7)).toEqual({
      current: { from: "2026-12-15", to: "2026-12-21" },
      previous: { from: "2026-12-08", to: "2026-12-14" },
    });
  });
});
