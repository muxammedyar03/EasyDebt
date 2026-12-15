import { NextRequest } from "next/server";
import { POST, DEFAULT_PUSH_NOTIFICATION_TYPES } from "../route";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/security/permission-access";
import { prisma } from "@/lib/prisma";

jest.mock("@/lib/auth", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/security/permission-access", () => ({ hasPermission: jest.fn() }));
jest.mock("@/lib/prisma", () => ({ prisma: { userPushPreferences: { upsert: jest.fn() } } }));

const session = getSession as jest.Mock;
const permission = hasPermission as jest.Mock;
const upsert = prisma.userPushPreferences.upsert as jest.Mock;
const request = (body: unknown) =>
  new NextRequest("http://localhost/api/push/preferences", {
    method: "POST",
    body: JSON.stringify(body),
  });

beforeEach(() => {
  jest.clearAllMocks();
  session.mockResolvedValue({ userId: 9, username: "user", role: "USER", clientId: 4 });
  permission.mockResolvedValue(true);
  upsert.mockResolvedValue({ enabled: true, notification_types: DEFAULT_PUSH_NOTIFICATION_TYPES });
});

test("first enable replaces the client's empty bootstrap list with the event-category defaults", async () => {
  const response = await POST(request({ enabled: true, notification_types: [] }));

  expect(response.status).toBe(200);
  expect(upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { user_id: 9 },
      create: expect.objectContaining({
        enabled: true,
        notification_types: [
          "OVERDUE_PAYMENT",
          "DEBT_LIMIT_EXCEEDED",
          "PAYMENT_RECEIVED",
          "DEBT_ADDED",
          "PAYMENT_REMINDER",
        ],
      }),
      update: expect.objectContaining({ enabled: true, notification_types: [] }),
    }),
  );
  expect(DEFAULT_PUSH_NOTIFICATION_TYPES).not.toContain("HOSTING_REMINDER");
});

test("an update that omits categories leaves the user's saved category selection untouched", async () => {
  const response = await POST(request({ enabled: true }));

  expect(response.status).toBe(200);
  expect(upsert.mock.calls[0][0].update).toEqual({ enabled: true });
});

test("an explicit saved category selection is preserved on update", async () => {
  const response = await POST(request({ enabled: true, notification_types: ["PAYMENT_RECEIVED"] }));

  expect(response.status).toBe(200);
  expect(upsert.mock.calls[0][0].update).toEqual({ enabled: true, notification_types: ["PAYMENT_RECEIVED"] });
});
