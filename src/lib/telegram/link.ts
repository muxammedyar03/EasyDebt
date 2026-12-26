/**
 * Linking a user's Telegram chat without typing a chat id: the app makes a one-time token, the user opens
 * t.me/<bot>?start=<token>, and the bot's /start handler binds that chat to the user who made the token.
 * The user's shop and role come from their account, so each person gets the notices meant for them.
 */
import { createHash, randomBytes } from "node:crypto";

import { prisma } from "@/lib/prisma";

import { sendTelegramText, telegramBotUsername } from "./bot-api";

const TOKEN_TTL_MS = 15 * 60_000;

export const hashLinkToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Deep link for the signed-in user; null when the bot is not set up. */
export async function createTelegramLink(userId: number): Promise<{ url: string; expiresAt: Date } | null> {
  const username = await telegramBotUsername();
  if (!username) return null;
  const token = randomBytes(24).toString("base64url"); // 32 chars, within Telegram's 64-char start limit
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS);
  await prisma.$transaction([
    prisma.telegramLinkToken.deleteMany({ where: { user_id: userId, used_at: null } }),
    prisma.telegramLinkToken.create({
      data: { token_hash: hashLinkToken(token), user_id: userId, expires_at: expiresAt },
    }),
  ]);
  return { url: `https://t.me/${username}?start=${token}`, expiresAt };
}

const ROLE_NAMES: Record<string, string> = { SUPER_ADMIN: "Superadmin", ADMIN: "Administrator", USER: "Xodim" };

export type TelegramUpdate = {
  update_id: number;
  message?: {
    text?: string;
    chat?: { id: number; type?: string };
    from?: { id: number; username?: string; first_name?: string; is_bot?: boolean };
  };
};

/** Handles one update from Telegram (webhook or polling). Returns what it did, for logs and tests. */
export async function handleTelegramUpdate(update: TelegramUpdate): Promise<string> {
  const message = update.message;
  const text = message?.text?.trim() ?? "";
  const chat = message?.chat;
  if (!chat || !text.startsWith("/")) return "ignored";
  const chatId = String(chat.id);

  if (text === "/stop") {
    const removed = await prisma.telegramLink.deleteMany({ where: { chat_id: chatId } });
    await sendTelegramText(
      chatId,
      removed.count > 0 ? "EasyDebt bildirishnomalari o'chirildi." : "Bu chat EasyDebt'ga ulanmagan.",
    );
    return "stopped";
  }

  if (!text.startsWith("/start")) return "ignored";
  const token = text.split(/\s+/)[1];
  if (!token) {
    await sendTelegramText(
      chatId,
      "Salom! EasyDebt bildirishnomalarini olish uchun ilovada Profil → Telegram bo'limida «Telegram'ni ulash» tugmasini bosing.",
    );
    return "no-token";
  }
  if (chat.type && chat.type !== "private") {
    await sendTelegramText(chatId, "Bildirishnomalar faqat shaxsiy chatga ulanadi. Botga shaxsiy xabarda yozing.");
    return "not-private";
  }

  const now = new Date();
  const linked = await prisma.$transaction(async (tx) => {
    const row = await tx.telegramLinkToken.findUnique({
      where: { token_hash: hashLinkToken(token) },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            first_name: true,
            role: true,
            is_active: true,
            client: { select: { name: true, is_active: true } },
          },
        },
      },
    });
    if (!row || row.used_at || row.expires_at < now || !row.user.is_active || !row.user.client.is_active) return null;
    const used = await tx.telegramLinkToken.updateMany({
      where: { id: row.id, used_at: null },
      data: { used_at: now },
    });
    if (used.count === 0) return null;
    const data = {
      chat_id: chatId,
      tg_username: message?.from?.username ?? null,
      tg_first_name: message?.from?.first_name ?? null,
      linked_at: now,
    };
    await tx.telegramLink.upsert({
      where: { user_id: row.user.id },
      update: data,
      create: { user_id: row.user.id, ...data },
    });
    return row.user;
  });

  if (!linked) {
    await sendTelegramText(
      chatId,
      "Havola eskirgan yoki ishlatilgan. Ilovada «Telegram'ni ulash» tugmasini qayta bosing.",
    );
    return "invalid-token";
  }
  await sendTelegramText(
    chatId,
    [
      "✅ EasyDebt ulandi.",
      `Foydalanuvchi: ${linked.first_name || linked.username}`,
      `Magazin: ${linked.client.name}`,
      `Rol: ${ROLE_NAMES[linked.role] ?? linked.role}`,
      "Endi sizga tegishli bildirishnomalar shu yerga keladi. O'chirish uchun /stop yozing.",
    ].join("\n"),
  );
  return "linked";
}
