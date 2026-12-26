import { countRatings } from "../rating-counts";

describe("countRatings", () => {
  it("counts each rating and ignores unknown or missing", () => {
    expect(countRatings(["high", "high", "medium", "critical", undefined, "weird"])).toEqual({
      high: 2,
      medium: 1,
      critical: 1,
    });
  });
  it("is zero for an empty list", () => {
    expect(countRatings([])).toEqual({ high: 0, medium: 0, critical: 0 });
  });
});
