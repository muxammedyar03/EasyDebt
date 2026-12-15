import {
  isValidTelegramChatId,
  normalizeTelegramChatId,
  parseTelegramClientId,
  telegramBotConfigSchema,
  telegramClientSettingsSchema,
} from "@/lib/telegram/admin-config";

describe("Telegram admin input validation", () => {
  it("normalizes optional chat IDs while accepting signed Telegram group IDs", () => {
    expect(normalizeTelegramChatId("  ")).toBeNull();
    expect(isValidTelegramChatId("123456789")).toBe(true);
    expect(isValidTelegramChatId("-1001234567890")).toBe(true);
    expect(isValidTelegramChatId("0")).toBe(false);
    expect(isValidTelegramChatId("12abc")).toBe(false);
  });

  it("accepts only positive safe shop IDs", () => {
    expect(parseTelegramClientId("17")).toBe(17);
    expect(parseTelegramClientId("0")).toBeNull();
    expect(parseTelegramClientId("-2")).toBeNull();
    expect(parseTelegramClientId("2.4")).toBeNull();
    expect(parseTelegramClientId("9007199254740992")).toBeNull();
  });

  it("rejects malformed superadmin chat IDs and conflicting token actions", () => {
    expect(telegramBotConfigSchema.safeParse({ superadminChatId: "not-a-chat" }).success).toBe(false);
    expect(telegramBotConfigSchema.safeParse({ deleteToken: true, token: "secret" }).success).toBe(false);
    expect(telegramBotConfigSchema.safeParse({ token: "" }).success).toBe(true);
  });

  it("validates shop event toggles, backup mode, and strict 24-hour HH:mm time", () => {
    const valid = { chatId: "-1001234567890", eventTypes: ["DEBT"], backupMode: "BOTH", backupTime: "23:45" };
    expect(telegramClientSettingsSchema.safeParse(valid).success).toBe(true);
    expect(telegramClientSettingsSchema.safeParse({ ...valid, eventTypes: ["UNKNOWN"] }).success).toBe(false);
    expect(telegramClientSettingsSchema.safeParse({ ...valid, eventTypes: ["DEBT", "DEBT"] }).success).toBe(false);
    expect(telegramClientSettingsSchema.safeParse({ ...valid, backupMode: "SOMEWHERE" }).success).toBe(false);
    expect(telegramClientSettingsSchema.safeParse({ ...valid, backupTime: "24:00" }).success).toBe(false);
    expect(telegramClientSettingsSchema.safeParse({ ...valid, chatId: "", backupMode: "OFF" }).success).toBe(false);
    expect(
      telegramClientSettingsSchema.safeParse({ ...valid, chatId: "", eventTypes: [], backupMode: "SHOP" }).success,
    ).toBe(false);
    expect(
      telegramClientSettingsSchema.safeParse({ ...valid, chatId: "", eventTypes: [], backupMode: "BOTH" }).success,
    ).toBe(false);
    expect(
      telegramClientSettingsSchema.safeParse({ ...valid, chatId: "", eventTypes: [], backupMode: "SUPERADMIN" })
        .success,
    ).toBe(true);
  });
});
