import { prisma } from "@/lib/prisma";
import { auditEventTypes, ingestTelegramEvents, notificationEventType, retryAt } from "../outbox";

jest.mock("@/lib/prisma", () => ({
  prisma: {
    telegramBotConfig: { findUnique: jest.fn() },
    telegramClientSettings: { findMany: jest.fn(), update: jest.fn() },
    $transaction: jest.fn(),
  },
}));
jest.mock("../crypto", () => ({ decryptTelegramBotToken: jest.fn(() => "test-token") }));

it("maps audit events to their category and operation toggles", () => {
  expect(auditEventTypes({ action: "PAYMENT_ADDED", entity_type: "PAYMENT" })).toEqual(["PAYMENT", "ADD"]);
  expect(auditEventTypes({ action: "DEBT_UPDATED", entity_type: "DEBT" })).toEqual(["DEBT", "EDIT"]);
  expect(auditEventTypes({ action: "LOGIN", entity_type: "USER" })).toEqual(["LOGIN"]);
  expect(auditEventTypes({ action: "UPDATE", entity_type: "SETTINGS" })).toEqual(["PERMISSION", "EDIT"]);
  expect(auditEventTypes({ action: "UNDO", entity_type: "PAYMENT" })).toEqual(["CANCEL"]);
  expect(auditEventTypes({ action: "CANCEL", entity_type: "DEBT" })).toEqual(["CANCEL"]);
  expect(auditEventTypes({ action: "CREATE", entity_type: "COMPANY" })).toEqual(["ADD"]);
  expect(auditEventTypes({ action: "UPDATE", entity_type: "COMPANY" })).toEqual(["EDIT"]);
});

it("maps application notifications only to supported admin event toggles", () => {
  expect(notificationEventType("PAYMENT_RECEIVED")).toBeNull();
  expect(notificationEventType("DEBT_ADDED")).toBeNull();
  expect(notificationEventType("OVERDUE_PAYMENT")).toBe("OVERDUE");
  expect(notificationEventType("DEBT_LIMIT_EXCEEDED")).toBe("DEBT_LIMIT");
  expect(notificationEventType("PAYMENT_REMINDER")).toBe("PAYMENT_REMINDER");
  expect(notificationEventType("UNSUPPORTED")).toBeNull();
});

it("uses bounded exponential retry delays", () => {
  const now = 1_000_000;
  expect(retryAt(1, now).getTime()).toBe(now + 30_000);
  expect(retryAt(3, now).getTime()).toBe(now + 120_000);
  expect(retryAt(20, now).getTime()).toBe(now + 3_600_000);
});

it("leaves both event cursors untouched when there is no active bot", async () => {
  (prisma.telegramClientSettings.findMany as jest.Mock).mockResolvedValue([{ client_id: 4 }]);
  (prisma.telegramBotConfig.findUnique as jest.Mock).mockResolvedValue(null);

  expect(await ingestTelegramEvents()).toEqual({ queued: 0, skipped: 1, botActive: false });
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

it("leaves both event cursors untouched until the shop has an admin destination", async () => {
  (prisma.telegramClientSettings.findMany as jest.Mock).mockResolvedValue([{ client_id: 4 }]);
  (prisma.telegramBotConfig.findUnique as jest.Mock).mockResolvedValue({
    enabled: true,
    token_ciphertext: "ciphertext",
  });
  const lockedSettings = {
    client_id: 4,
    chat_id: null,
    event_types: ["PAYMENT"],
    backup_mode: "OFF",
    backup_time: "02:00",
    last_audit_id: 10,
    last_notification_id: 20,
  };
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([lockedSettings]),
    auditLog: { findMany: jest.fn() },
    notification: { findMany: jest.fn() },
    telegramDelivery: { createMany: jest.fn() },
    telegramClientSettings: { update: jest.fn() },
  };
  (prisma.$transaction as jest.Mock).mockImplementation((work: (client: typeof tx) => unknown) => work(tx));

  expect(await ingestTelegramEvents()).toEqual({ queued: 0, skipped: 1, botActive: true });
  expect(tx.auditLog.findMany).not.toHaveBeenCalled();
  expect(tx.notification.findMany).not.toHaveBeenCalled();
  expect(tx.telegramClientSettings.update).not.toHaveBeenCalled();
});
