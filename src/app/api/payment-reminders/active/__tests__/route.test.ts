import { NextRequest } from "next/server";
import { GET } from "../route";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/security/permission-access";
import { paymentReminderService } from "@/lib/services/payment-reminder.service";

jest.mock("@/lib/auth", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/security/permission-access", () => ({ hasPermission: jest.fn() }));
jest.mock("@/lib/services/payment-reminder.service", () => ({
  paymentReminderService: { getActiveReminderForDebtor: jest.fn() },
}));

describe("GET /api/payment-reminders/active", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getSession as jest.Mock).mockResolvedValue({ userId: 7, role: "USER", clientId: 10 });
    (hasPermission as jest.Mock).mockResolvedValue(true);
    (paymentReminderService.getActiveReminderForDebtor as jest.Mock).mockResolvedValue({ id: 50, status: "NOTIFIED" });
  });

  it("uses the authenticated tenant and debtor id for the active lookup", async () => {
    const response = await GET(new NextRequest("http://localhost/api/payment-reminders/active?debtor_id=22"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { id: 50, status: "NOTIFIED" } });
    expect(paymentReminderService.getActiveReminderForDebtor).toHaveBeenCalledWith(10, 22);
    expect(hasPermission).toHaveBeenCalledWith(expect.objectContaining({ clientId: 10 }), "reminders.view");
  });

  it("preserves reminder view permission checks", async () => {
    (hasPermission as jest.Mock).mockResolvedValue(false);

    const response = await GET(new NextRequest("http://localhost/api/payment-reminders/active?debtor_id=22"));

    expect(response.status).toBe(403);
    expect(paymentReminderService.getActiveReminderForDebtor).not.toHaveBeenCalled();
  });

  it("rejects an invalid debtor id", async () => {
    const response = await GET(new NextRequest("http://localhost/api/payment-reminders/active?debtor_id=0"));

    expect(response.status).toBe(400);
    expect(paymentReminderService.getActiveReminderForDebtor).not.toHaveBeenCalled();
  });
});
