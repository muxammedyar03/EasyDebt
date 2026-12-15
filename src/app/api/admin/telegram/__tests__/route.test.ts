import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptTelegramBotToken } from "@/lib/telegram/crypto";
import { validateTelegramBotToken } from "@/lib/telegram/admin-api";
import { GET, PUT } from "@/app/api/admin/telegram/route";
import { PUT as PUTShopSettings } from "@/app/api/admin/telegram/clients/[clientId]/route";

jest.mock("@/lib/auth", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    telegramBotConfig: { findUnique: jest.fn(), upsert: jest.fn() },
    client: { findMany: jest.fn(), findUnique: jest.fn() },
    telegramClientSettings: { findMany: jest.fn(), findUnique: jest.fn(), upsert: jest.fn() },
    auditLog: { aggregate: jest.fn() },
    notification: { aggregate: jest.fn() },
  },
}));
jest.mock("@/lib/telegram/crypto", () => ({ encryptTelegramBotToken: jest.fn(() => "ciphertext-result") }));
jest.mock("@/lib/telegram/admin-api", () => ({ validateTelegramBotToken: jest.fn() }));

const mockedPrisma = prisma as unknown as {
  telegramBotConfig: { findUnique: jest.Mock; upsert: jest.Mock };
  client: { findMany: jest.Mock; findUnique: jest.Mock };
  telegramClientSettings: { findMany: jest.Mock; findUnique: jest.Mock; upsert: jest.Mock };
  auditLog: { aggregate: jest.Mock };
  notification: { aggregate: jest.Mock };
};

function putRequest(body: unknown) {
  return new Request("http://localhost/api/admin/telegram", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

function putShopRequest(body: unknown) {
  return new Request("http://localhost/api/admin/telegram/clients/9", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

describe("/api/admin/telegram", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getSession).mockResolvedValue({ userId: 7, username: "root", clientId: 1, role: "SUPER_ADMIN" });
    mockedPrisma.telegramBotConfig.findUnique.mockResolvedValue({
      token_ciphertext: "private-ciphertext-value",
      bot_username: "easydebt_bot",
      superadmin_chat_id: "12345",
      enabled: true,
      updated_at: new Date("2026-01-01T00:00:00Z"),
    });
    mockedPrisma.client.findMany.mockResolvedValue([{ id: 1, name: "Asosiy do‘kon", is_active: true }]);
    mockedPrisma.client.findUnique.mockResolvedValue({ id: 9 });
    mockedPrisma.telegramClientSettings.findMany.mockResolvedValue([]);
    mockedPrisma.telegramClientSettings.findUnique.mockResolvedValue(null);
    mockedPrisma.telegramClientSettings.upsert.mockResolvedValue({
      client_id: 9,
      chat_id: "-1001234567890",
      event_types: ["DEBT"],
      backup_mode: "OFF",
      backup_time: "02:00",
    });
    mockedPrisma.auditLog.aggregate.mockResolvedValue({ _max: { id: 101 } });
    mockedPrisma.notification.aggregate.mockResolvedValue({ _max: { id: 202 } });
  });

  it("rejects unauthenticated and non-superadmin requests", async () => {
    jest.mocked(getSession).mockResolvedValueOnce(null);
    expect((await GET()).status).toBe(401);
    jest.mocked(getSession).mockResolvedValueOnce({ userId: 8, username: "admin", clientId: 1, role: "ADMIN" });
    expect((await GET()).status).toBe(403);
    expect(mockedPrisma.client.findMany).not.toHaveBeenCalled();
  });

  it("returns only configured status and never ciphertext or plaintext token", async () => {
    const response = await GET();
    const body = await response.text();
    expect(response.status).toBe(200);
    expect(body).toContain('"configured":true');
    expect(body).not.toContain("private-ciphertext-value");
    expect(body).not.toContain("123456:plaintext-token");
    expect(body).not.toContain("token_ciphertext");
  });

  it("retains the saved token when token is blank and returns no credential", async () => {
    mockedPrisma.telegramBotConfig.upsert.mockResolvedValue({
      token_ciphertext: "private-ciphertext-value",
      bot_username: "easydebt_bot",
      superadmin_chat_id: "98765",
      enabled: true,
      updated_at: new Date("2026-01-01T00:00:00Z"),
    });
    const response = await PUT(putRequest({ token: "  ", superadminChatId: "98765", enabled: true }));
    const body = await response.text();
    expect(response.status).toBe(200);
    expect(mockedPrisma.telegramBotConfig.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.not.objectContaining({ token_ciphertext: expect.anything() }),
      }),
    );
    expect(validateTelegramBotToken).not.toHaveBeenCalled();
    expect(encryptTelegramBotToken).not.toHaveBeenCalled();
    expect(body).not.toContain("private-ciphertext-value");
  });

  it("rejects invalid chat IDs before attempting token validation or persistence", async () => {
    const response = await PUT(putRequest({ superadminChatId: "chat-123" }));
    expect(response.status).toBe(400);
    expect(validateTelegramBotToken).not.toHaveBeenCalled();
    expect(mockedPrisma.telegramBotConfig.upsert).not.toHaveBeenCalled();
  });

  it("does not allow enabling without an existing or newly validated token", async () => {
    mockedPrisma.telegramBotConfig.findUnique.mockResolvedValueOnce({
      token_ciphertext: null,
      bot_username: null,
      superadmin_chat_id: "12345",
      enabled: false,
    });
    const response = await PUT(putRequest({ enabled: true }));
    expect(response.status).toBe(400);
    expect(mockedPrisma.telegramBotConfig.upsert).not.toHaveBeenCalled();
  });

  it("rejects events or shop backups that have no shop chat destination", async () => {
    const eventResponse = await PUTShopSettings(
      putShopRequest({ chatId: "", eventTypes: ["DEBT"], backupMode: "OFF", backupTime: "02:00" }),
      { params: Promise.resolve({ clientId: "9" }) },
    );
    expect(eventResponse.status).toBe(400);

    const backupResponse = await PUTShopSettings(
      putShopRequest({ chatId: "", eventTypes: [], backupMode: "SHOP", backupTime: "02:00" }),
      { params: Promise.resolve({ clientId: "9" }) },
    );
    expect(backupResponse.status).toBe(400);
    expect(mockedPrisma.telegramClientSettings.upsert).not.toHaveBeenCalled();
  });

  it("requires a superadmin destination for SUPERADMIN backups", async () => {
    mockedPrisma.telegramBotConfig.findUnique.mockResolvedValueOnce({ superadmin_chat_id: null });
    const response = await PUTShopSettings(
      putShopRequest({ chatId: "", eventTypes: [], backupMode: "SUPERADMIN", backupTime: "02:00" }),
      { params: Promise.resolve({ clientId: "9" }) },
    );
    expect(response.status).toBe(400);
    expect(mockedPrisma.telegramClientSettings.upsert).not.toHaveBeenCalled();
  });

  it("seeds cursors from only the requested tenant when creating shop settings", async () => {
    const response = await PUTShopSettings(
      putShopRequest({ chatId: "-1001234567890", eventTypes: ["DEBT"], backupMode: "OFF", backupTime: "02:00" }),
      { params: Promise.resolve({ clientId: "9" }) },
    );
    expect(response.status).toBe(200);
    expect(mockedPrisma.auditLog.aggregate).toHaveBeenCalledWith({ where: { client_id: 9 }, _max: { id: true } });
    expect(mockedPrisma.notification.aggregate).toHaveBeenCalledWith({ where: { client_id: 9 }, _max: { id: true } });
    expect(mockedPrisma.telegramClientSettings.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ last_audit_id: 101, last_notification_id: 202 }),
        update: expect.not.objectContaining({
          last_audit_id: expect.anything(),
          last_notification_id: expect.anything(),
        }),
      }),
    );
  });
});
