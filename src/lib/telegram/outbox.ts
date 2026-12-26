/**
 * Telegram copies of in-app notifications. Each notification is queued in the same transaction that
 * creates it (like push deliveries) and sent by the cron worker, with retries.
 *
 * Who gets it: a notification addressed to a user goes to that user; a shop-wide one goes to the shop's
 * admins and, for a branch, to the account owner (admins of the main shop). Cashiers only get what is
 * addressed to them. Only users who linked Telegram from the app receive anything.
 */
import { randomUUID } from "node:crypto";
import { Prisma, type Notification } from "@prisma/client";

import { prisma } from "@/lib/prisma";

import { callTelegram, isTelegramConfigured, sendTelegramText, telegramUpdatesMode } from "./bot-api";
import { handleTelegramUpdate, type TelegramUpdate } from "./link";

const MAX_ATTEMPTS = 8;
const LEASE_SECONDS = 60;

type Db = Prisma.TransactionClient | typeof prisma;

export async function telegramRecipients(db: Db, clientId: number, userId: number | null) {
  if (userId) {
    const user = await db.user.findFirst({
      where: { id: userId, is_active: true, telegram_link: { isNot: null } },
      select: { id: true, telegram_link: { select: { chat_id: true } } },
    });
    return user?.telegram_link ? [{ userId: user.id, chatId: user.telegram_link.chat_id }] : [];
  }
  const client = await db.client.findUnique({ where: { id: clientId }, select: { parent_client_id: true } });
  const shopIds = [clientId, ...(client?.parent_client_id ? [client.parent_client_id] : [])];
  const users = await db.user.findMany({
    where: { client_id: { in: shopIds }, role: "ADMIN", is_active: true, telegram_link: { isNot: null } },
    select: { id: true, telegram_link: { select: { chat_id: true } } },
  });
  return users.flatMap((u) => (u.telegram_link ? [{ userId: u.id, chatId: u.telegram_link.chat_id }] : []));
}

/** Queues Telegram copies of a notification (call inside the transaction that creates it). */
export async function enqueueNotificationTelegram(tx: Prisma.TransactionClient, notification: Notification) {
  const recipients = await telegramRecipients(tx, notification.client_id, notification.user_id);
  if (recipients.length === 0) return;
  const shop = await tx.client.findUnique({ where: { id: notification.client_id }, select: { name: true } });
  const text = [`🏪 ${shop?.name ?? ""}`, notification.title, notification.message].filter(Boolean).join("\n");
  await tx.telegramMessage.createMany({
    data: recipients.map((r) => ({
      client_id: notification.client_id,
      user_id: r.userId,
      chat_id: r.chatId,
      text,
      dedupe_key: `notification-${notification.id}`,
    })),
    skipDuplicates: true,
  });
}

function claimQuery(token: string) {
  return Prisma.sql`UPDATE telegram_messages SET lease_token=${token}::uuid,
    locked_until=NOW() + ${LEASE_SECONDS} * INTERVAL '1 second', attempts=attempts+1
    WHERE id=(SELECT id FROM telegram_messages
      WHERE status='PENDING' AND available_at<=NOW()
        AND (locked_until IS NULL OR locked_until<NOW())
      ORDER BY available_at, id FOR UPDATE SKIP LOCKED LIMIT 1)
    RETURNING id`;
}

const retryAt = (attempts: number) => new Date(Date.now() + Math.min(3600, 30 * 2 ** Math.max(0, attempts - 1)) * 1000);

/** Sends queued messages; safe to run from several workers at once. */
export async function processTelegramMessages(limit = 30): Promise<number> {
  if (!isTelegramConfigured()) return 0;
  const deadline = Date.now() + 25_000;
  let processed = 0;
  while (processed < limit && Date.now() < deadline) {
    const token = randomUUID();
    const claimed = await prisma.$queryRaw<Array<{ id: number }>>(claimQuery(token));
    if (!claimed.length) break;
    const where = { id: claimed[0].id, lease_token: token, status: "PENDING" };
    const message = await prisma.telegramMessage.findFirst({
      where,
      include: { user: { select: { is_active: true, telegram_link: { select: { chat_id: true } } } } },
    });
    if (!message) continue;
    processed++;
    const finish = (status: string, error: string | null = null, availableAt?: Date) =>
      prisma.telegramMessage.updateMany({
        where,
        data: {
          status,
          last_error: error,
          lease_token: null,
          locked_until: null,
          ...(availableAt ? { available_at: availableAt } : {}),
          ...(status === "SENT" ? { sent_at: new Date() } : {}),
        },
      });
    // The user unlinked or changed chats since the message was queued.
    if (!message.user.is_active || message.user.telegram_link?.chat_id !== message.chat_id) {
      await finish("CANCELLED", "Recipient unlinked");
      continue;
    }
    if (message.attempts > MAX_ATTEMPTS || Date.now() - message.created_at.getTime() > 86_400_000) {
      await finish("FAILED", "Retry window exhausted");
      continue;
    }
    const result = await sendTelegramText(message.chat_id, message.text);
    if (result.ok) {
      await finish("SENT");
    } else if (result.status === 403 || result.status === 400) {
      // Blocked bot or chat gone: stop writing there until the user links again.
      await prisma.telegramLink.deleteMany({ where: { user_id: message.user_id, chat_id: message.chat_id } });
      await finish("CANCELLED", result.description.slice(0, 300));
    } else {
      await prisma.telegramMessage.updateMany({
        where,
        data: {
          status: "PENDING",
          last_error: result.description.slice(0, 300),
          lease_token: null,
          locked_until: null,
          available_at: retryAt(message.attempts),
        },
      });
    }
  }
  return processed;
}

/** Polling mode: reads new bot updates (/start links) with getUpdates. */
export async function pollTelegramUpdates(): Promise<number> {
  if (!isTelegramConfigured() || telegramUpdatesMode() !== "polling") return 0;
  const state = await prisma.telegramBotState.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  const updates = await callTelegram<TelegramUpdate[]>("getUpdates", {
    offset: Number(state.update_offset),
    timeout: 0,
    allowed_updates: ["message"],
  });
  if (!updates.ok || updates.result.length === 0) return 0;
  for (const update of updates.result) {
    try {
      await handleTelegramUpdate(update);
    } catch (error) {
      console.error(`[telegram] update ${update.update_id} failed:`, error);
    }
  }
  const next = Math.max(...updates.result.map((u) => u.update_id)) + 1;
  await prisma.telegramBotState.update({ where: { id: 1 }, data: { update_offset: BigInt(next) } });
  return updates.result.length;
}

/** Best-effort immediate send after an important event; the cron worker retries anything left. */
export function kickTelegramWorker() {
  if (!isTelegramConfigured()) return;
  void processTelegramMessages(10).catch((error) => console.error("[telegram] worker failed:", error));
}
