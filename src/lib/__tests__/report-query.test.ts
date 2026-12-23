import { parseReportQuery, reportPeriod } from "../report-query";
it("uses Tashkent days, a rolling week and the full calendar month", () => {
  const daily = reportPeriod(parseReportQuery({ date: "2026-01-10" }));
  expect(daily.gte.toISOString()).toBe("2026-01-09T19:00:00.000Z");
  expect(daily.lt.toISOString()).toBe("2026-01-10T19:00:00.000Z");
  expect(reportPeriod(parseReportQuery({ date: "2026-01-03", range: "week" })).from).toBe("2025-12-28");
  expect(reportPeriod(parseReportQuery({ date: "2024-02-29", range: "month" })).to).toBe("2024-02-29");
});
it.each([
  { date: "2026-02-30" },
  { date: ["2026-01-01"] },
  { range: "all" },
  { paymentsPage: "0" },
  { debtsPage: "-1" },
  { paymentsPage: "1.2" },
  { paymentsPage: "Infinity" },
])("rejects invalid query %p", (params) => {
  expect(() => parseReportQuery(params)).toThrow();
});
