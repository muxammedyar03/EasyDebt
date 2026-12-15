import { POST } from "../route";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/security/permission-access";
import { prisma } from "@/lib/prisma";
import { getVapidKeys } from "@/lib/push/vapid-keys";
import { sendPushNotification } from "@/lib/push/push-service";

jest.mock("@/lib/auth", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/security/permission-access", () => ({ hasPermission: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    userPushPreferences: { findUnique: jest.fn() },
    pushSubscription: { findMany: jest.fn(), deleteMany: jest.fn() },
    notification: { create: jest.fn() },
  },
}));
jest.mock("@/lib/push/vapid-keys", () => ({ getVapidKeys: jest.fn() }));
jest.mock("@/lib/push/push-service", () => ({ sendPushNotification: jest.fn() }));

const session = getSession as jest.Mock;
const permission = hasPermission as jest.Mock;
const findPreferences = prisma.userPushPreferences.findUnique as jest.Mock;
const findSubscriptions = prisma.pushSubscription.findMany as jest.Mock;
const vapidKeys = getVapidKeys as jest.Mock;
const sendPush = sendPushNotification as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  session.mockResolvedValue({ userId: 12, username: "user", role: "USER", clientId: 6 });
  permission.mockResolvedValue(true);
  findPreferences.mockResolvedValue({ enabled: true });
  findSubscriptions.mockResolvedValue([
    { id: 31, endpoint: "https://push.example.test/one", p256dh: "p256dh", auth: "auth" },
  ]);
  vapidKeys.mockReturnValue({ publicKey: "public", privateKey: "private" });
  sendPush.mockResolvedValue("sent");
});

test("requires an authenticated account and does not inspect subscriptions without one", async () => {
  session.mockResolvedValueOnce(null);

  expect((await POST()).status).toBe(401);
  expect(findSubscriptions).not.toHaveBeenCalled();
});

test("requires push-settings management permission", async () => {
  permission.mockResolvedValueOnce(false);

  expect((await POST()).status).toBe(403);
  expect(findSubscriptions).not.toHaveBeenCalled();
});

test("sends a real push to tenant-scoped subscriptions and reports provider acceptance accurately", async () => {
  const response = await POST();
  const body = await response.json();

  expect(response.status).toBe(200);
  expect(findPreferences).toHaveBeenCalledWith({
    where: { user_id: 12, user: { client_id: 6 } },
    select: { enabled: true },
  });
  expect(findSubscriptions).toHaveBeenCalledWith({
    where: { user_id: 12, user: { client_id: 6 } },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  expect(sendPush).toHaveBeenCalledWith(
    expect.objectContaining({ endpoint: "https://push.example.test/one" }),
    expect.objectContaining({ title: "Test push", tag: expect.any(String) }),
  );
  expect(body).toMatchObject({ success: true, accepted: 1, attempted: 1, failed: 0 });
  expect(body.message).toContain("does not guarantee device delivery");
  expect(prisma.notification.create).not.toHaveBeenCalled();
});

test("returns an actionable configuration error when VAPID keys are missing", async () => {
  vapidKeys.mockImplementationOnce(() => {
    throw new Error("VAPID keys are not configured");
  });

  const response = await POST();
  expect(response.status).toBe(503);
  expect((await response.json()).error).toContain("VAPID keys are missing");
  expect(sendPush).not.toHaveBeenCalled();
});

test("does not claim success when no push provider accepts the test", async () => {
  sendPush.mockResolvedValueOnce("retryable");

  const response = await POST();
  expect(response.status).toBe(502);
  expect((await response.json()).error).toContain("did not accept");
});
