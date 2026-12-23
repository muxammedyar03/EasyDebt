import { NextRequest } from "next/server";
import { GET } from "../route";
import { getSession } from "@/lib/auth";
import { reportsService } from "@/lib/services/reports.service";
jest.mock("@/lib/auth", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/services/reports.service", () => ({ reportsService: { exportReport: jest.fn() } }));
jest.mock("@/lib/security/permission-access", () => ({ hasPermission: jest.fn().mockResolvedValue(true) }));
jest.mock("next-intl/server", () => ({
  getTranslations: jest.fn().mockResolvedValue((key: string) => key),
  getLocale: jest.fn().mockResolvedValue("ru"),
}));
jest.mock("@/entities/settings/api/settings.repository", () => ({
  settingsRepository: { getTimeZone: jest.fn().mockResolvedValue("Asia/Tashkent") },
}));
const session = getSession as jest.Mock;
const exportReport = reportsService.exportReport as jest.Mock;
const request = (query = "") => new NextRequest(`http://localhost/api/reports/export?${query}`);
beforeEach(() => {
  jest.clearAllMocks();
  session.mockResolvedValue({ clientId: 7 });
});
it("requires authentication and tenant context", async () => {
  session.mockResolvedValueOnce(null);
  expect((await GET(request())).status).toBe(401);
  session.mockResolvedValueOnce({});
  expect((await GET(request())).status).toBe(403);
  expect(exportReport).not.toHaveBeenCalled();
});
it("rejects invalid periods before starting a download", async () => {
  expect((await GET(request("date=2026-02-30"))).status).toBe(400);
  expect(exportReport).not.toHaveBeenCalled();
});
it("exports an xlsx from the session tenant, ignores a supplied clientId and forbids caching", async () => {
  exportReport.mockImplementation(async (_id, _query, consume) =>
    consume([
      {
        kind: "payment",
        id: 1,
        debtor_external_id: "7-debtor",
        debtor_name: "=CMD()",
        amount: "10.20",
        payment_type: "CASH",
        created_at: "2026-01-10T00:00:00Z",
        note: null,
      },
    ]),
  );
  const response = await GET(request("date=2026-01-10&clientId=999"));
  const bytes = new Uint8Array(await response.arrayBuffer());
  expect(exportReport.mock.calls[0][0]).toBe(7);
  expect(response.headers.get("content-type")).toContain("spreadsheetml.sheet");
  expect(response.headers.get("content-disposition")).toContain(".xlsx");
  expect(String.fromCharCode(bytes[0], bytes[1])).toBe("PK");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});
it("fails with an error rather than delivering a partial export", async () => {
  exportReport.mockRejectedValue(new Error("database secret"));
  const response = await GET(request());
  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain("database secret");
});
