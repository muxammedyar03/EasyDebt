import { randomUUID } from "node:crypto";
import { mkdir, open, readFile, rm, lstat, realpath, chmod } from "node:fs/promises";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { exportTenant } from "@/lib/tenant-backup/service";
import { sealBackup } from "@/lib/tenant-backup/archive";
import { decryptTelegramBotToken } from "./crypto";

const MAX_ATTEMPTS = 8;
const LEASE_SECONDS = 120;
const TELEGRAM_DOCUMENT_LIMIT = 50 * 1024 * 1024;
const TIME_ZONE = "Asia/Tashkent";
const EVENT_TYPES = new Set([
  "PAYMENT",
  "DEBT",
  "DEBTOR",
  "PERMISSION",
  "LOGIN",
  "ADD",
  "EDIT",
  "DELETE",
  "CANCEL",
  "OVERDUE",
  "DEBT_LIMIT",
  "PAYMENT_REMINDER",
]);
type EventType =
  | "PAYMENT"
  | "DEBT"
  | "DEBTOR"
  | "PERMISSION"
  | "LOGIN"
  | "ADD"
  | "EDIT"
  | "DELETE"
  | "CANCEL"
  | "OVERDUE"
  | "DEBT_LIMIT"
  | "PAYMENT_REMINDER";
type TelegramConfig = { token_ciphertext: string | null; enabled: boolean; superadmin_chat_id: string | null };
type SettingRow = {
  client_id: number;
  chat_id: string | null;
  event_types: unknown;
  backup_mode: string;
  backup_time: string;
  last_audit_id: number;
  last_notification_id: number;
};

export function retryAt(attempts: number, now = Date.now()) {
  return new Date(now + Math.min(3600, 30 * 2 ** Math.max(0, attempts - 1)) * 1000);
}

function isEventType(value: unknown): value is EventType {
  return typeof value === "string" && EVENT_TYPES.has(value);
}

function normalizeChatId(value: string | null | undefined) {
  const chatId = value?.trim();
  return chatId && /^-?\d{1,20}$/.test(chatId) && /[1-9]/.test(chatId) ? chatId : "";
}

function cleanText(value: string, allowNewlines = false) {
  return Array.from(value, (char) => {
    const code = char.codePointAt(0)!;
    return (code < 32 && !(allowNewlines && (code === 9 || code === 10))) || code === 127 ? " " : char;
  }).join("");
}

function usableBot(config: TelegramConfig | null | undefined) {
  if (!config?.enabled || !config.token_ciphertext) return false;
  try {
    return Boolean(decryptTelegramBotToken(config.token_ciphertext).trim());
  } catch {
    return false;
  }
}

export function auditEventTypes(audit: { action: string; entity_type: string }): EventType[] {
  const action = audit.action.toUpperCase();
  const entity = audit.entity_type.toUpperCase();
  if (action === "LOGIN") return ["LOGIN"];
  if (/CANCEL|UNDO/.test(action)) return ["CANCEL"];
  const eventTypes: EventType[] = [];
  if (entity === "PAYMENT" || entity === "COMPANY_PAYMENT") eventTypes.push("PAYMENT");
  else if (entity === "DEBT" || entity === "COMPANY_DEBT") eventTypes.push("DEBT");
  else if (entity === "DEBTOR") eventTypes.push("DEBTOR");
  else if (/PERMISSION|USER_PERMISSION/.test(entity) || entity === "SETTINGS") eventTypes.push("PERMISSION");
  if (/^(CREATE|PAYMENT_ADDED|DEBT_ADDED|IMPORT)$/.test(action)) eventTypes.push("ADD");
  else if (/^(UPDATE|PAYMENT_UPDATED|DEBT_UPDATED)$/.test(action)) eventTypes.push("EDIT");
  else if (action === "DELETE") eventTypes.push("DELETE");
  return eventTypes;
}

export function notificationEventType(type: string): EventType | null {
  switch (type) {
    case "OVERDUE_PAYMENT":
      return "OVERDUE";
    case "DEBT_LIMIT_EXCEEDED":
      return "DEBT_LIMIT";
    case "PAYMENT_REMINDER":
      return "PAYMENT_REMINDER";
    default:
      return null;
  }
}

function selectedEventTypes(value: unknown) {
  return Array.isArray(value) ? new Set(value.filter(isEventType)) : new Set<EventType>();
}

function getTashkentParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { day: `${value.year}-${value.month}-${value.day}`, time: `${value.hour}:${value.minute}` };
}

function validBackupTime(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function outboxDirectory() {
  return path.resolve(process.env.TELEGRAM_OUTBOX_DIR?.trim() || "/app/uploads/telegram-outbox");
}

function safeArchivePath(filePath: string | null) {
  if (!filePath) return null;
  const root = outboxDirectory();
  const absolute = path.resolve(filePath);
  const filename = path.basename(absolute);
  if (path.dirname(absolute) !== root || !/^[0-9a-f-]{36}\.edbackup$/i.test(filename)) return null;
  return absolute;
}

async function removeArchive(filePath: string | null) {
  const safe = safeArchivePath(filePath);
  if (!safe) return;
  try {
    await rm(safe, { force: true });
  } catch {
    /* Best-effort cleanup; never expose filesystem details. */
  }
}

class TelegramApiError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
  }
}

async function telegramCall(
  token: string,
  method: "sendMessage" | "sendDocument",
  body: FormData | Record<string, unknown>,
) {
  let response: Response;
  try {
    response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      body: body instanceof FormData ? body : JSON.stringify(body),
      headers: body instanceof FormData ? undefined : { "content-type": "application/json" },
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new TelegramApiError("Telegram network request failed", true);
  }
  let payload: { ok?: boolean; description?: string; error_code?: number } = {};
  try {
    payload = (await response.json()) as typeof payload;
  } catch {
    /* Treat malformed responses as transient. */
  }
  if (!response.ok || payload.ok !== true) {
    const code = Number(payload.error_code ?? response.status);
    const description = (payload.description || "Telegram API rejected the request").replaceAll(token, "[redacted]");
    throw new TelegramApiError(description.slice(0, 500), code === 429 || code >= 500 || code === 408);
  }
}

async function sendAdminMessage(config: TelegramConfig, chatId: string, message: string) {
  if (!config.enabled || !config.token_ciphertext)
    throw new TelegramApiError("Telegram bot is not configured or active", false);
  if (!chatId) throw new TelegramApiError("Telegram destination is missing", false);
  let token: string;
  try {
    token = decryptTelegramBotToken(config.token_ciphertext);
  } catch {
    throw new TelegramApiError("Telegram bot credential could not be decrypted", false);
  }
  await telegramCall(token, "sendMessage", {
    chat_id: chatId,
    text: message.slice(0, 3900),
    disable_web_page_preview: true,
  });
}

async function createEventDelivery(
  tx: Prisma.TransactionClient,
  args: {
    clientId: number;
    sourceType: "AUDIT" | "NOTIFICATION";
    sourceId: number;
    eventType: EventType;
    chatId: string;
    message: string;
  },
) {
  await tx.telegramDelivery.createMany({
    data: [
      {
        client_id: args.clientId,
        kind: "MESSAGE",
        source_type: args.sourceType,
        source_id: String(args.sourceId),
        dedupe_key: `${args.sourceType.toLowerCase()}:${args.sourceId}:${args.eventType}`,
        event_type: args.eventType,
        chat_id: args.chatId,
        message: args.message.slice(0, 3900),
        status: "PENDING",
      },
    ],
    skipDuplicates: true,
  });
}

/** Ingest bounded batches while locking each shop cursor, so concurrent cron requests cannot skip events. */
export async function ingestTelegramEvents(batchSize = 100) {
  const clients = await prisma.telegramClientSettings.findMany({
    select: { client_id: true },
    orderBy: { client_id: "asc" },
  });
  const bot = await prisma.telegramBotConfig.findUnique({
    where: { id: 1 },
    select: { token_ciphertext: true, enabled: true, superadmin_chat_id: true },
  });
  if (!usableBot(bot)) return { queued: 0, skipped: clients.length, botActive: false };
  let queued = 0;
  let skipped = 0;
  for (const { client_id: clientId } of clients) {
    const count = await prisma.$transaction(
      async (tx) => {
        const rows = await tx.$queryRaw<SettingRow[]>(Prisma.sql`
        SELECT client_id, chat_id, event_types, backup_mode, backup_time, last_audit_id, last_notification_id
        FROM telegram_client_settings WHERE client_id=${clientId} FOR UPDATE SKIP LOCKED`);
        const settings = rows[0];
        if (!settings) return 0;
        const enabled = selectedEventTypes(settings.event_types);
        const chatId = normalizeChatId(settings.chat_id);
        if (!chatId) return -1;
        let count = 0;
        const audits = await tx.auditLog.findMany({
          where: { client_id: clientId, id: { gt: settings.last_audit_id } },
          orderBy: { id: "asc" },
          take: batchSize,
          select: { id: true, action: true, entity_type: true, entity_id: true, description: true, created_at: true },
        });
        for (const audit of audits) {
          const eventType = auditEventTypes(audit).find((candidate) => enabled.has(candidate));
          if (!eventType) continue;
          const details = [
            `Shop event: ${eventType}`,
            `Action: ${audit.action}`,
            audit.entity_id ? `Record: #${audit.entity_id}` : "",
            audit.description ? `Details: ${cleanText(audit.description).slice(0, 1800)}` : "",
            `At: ${audit.created_at.toISOString()}`,
          ]
            .filter(Boolean)
            .join("\n");
          await createEventDelivery(tx, {
            clientId,
            sourceType: "AUDIT",
            sourceId: audit.id,
            eventType,
            chatId,
            message: details,
          });
          count++;
        }
        if (audits.length)
          await tx.telegramClientSettings.update({
            where: { client_id: clientId },
            data: { last_audit_id: audits[audits.length - 1].id },
          });

        const notifications = await tx.notification.findMany({
          where: { client_id: clientId, id: { gt: settings.last_notification_id } },
          orderBy: { id: "asc" },
          take: batchSize,
          select: { id: true, type: true, title: true, message: true, created_at: true },
        });
        for (const notification of notifications) {
          const eventType = notificationEventType(notification.type);
          if (!eventType || !enabled.has(eventType)) continue;
          const message = cleanText(
            [
              `Shop notification: ${eventType}`,
              notification.title,
              notification.message,
              `At: ${notification.created_at.toISOString()}`,
            ]
              .filter(Boolean)
              .join("\n"),
            true,
          );
          await createEventDelivery(tx, {
            clientId,
            sourceType: "NOTIFICATION",
            sourceId: notification.id,
            eventType,
            chatId,
            message,
          });
          count++;
        }
        if (notifications.length)
          await tx.telegramClientSettings.update({
            where: { client_id: clientId },
            data: { last_notification_id: notifications[notifications.length - 1].id },
          });
        return count;
      },
      { timeout: 30_000, maxWait: 5_000 },
    );
    if (count === -1) skipped++;
    else queued += count;
  }
  return { queued, skipped, botActive: true };
}

async function writeArchive(contents: string) {
  const directory = outboxDirectory();
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await chmod(directory, 0o700);
  const filePath = path.join(directory, `${randomUUID()}.edbackup`);
  const handle = await open(filePath, "wx", 0o600);
  try {
    await handle.writeFile(contents, { encoding: "utf8" });
    await handle.sync();
  } catch (error) {
    await handle.close();
    await rm(filePath, { force: true });
    throw error;
  }
  await handle.close();
  return filePath;
}

async function reserveBackup(clientId: number, sourceId: string, chatId: string) {
  const lease = randomUUID();
  try {
    return await prisma.telegramDelivery.create({
      data: {
        client_id: clientId,
        kind: "BACKUP",
        source_type: "SCHEDULE",
        source_id: sourceId,
        dedupe_key: `backup:${sourceId}`,
        event_type: null,
        chat_id: chatId,
        message: "Encrypted EasyDebt tenant backup",
        status: "SENDING",
        lease_token: lease,
        locked_until: new Date(Date.now() + 15 * 60_000),
      },
      select: { id: true, lease_token: true },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return null;
    throw error;
  }
}

async function failReservedBackup(id: number, lease: string, message: string) {
  await prisma.telegramDelivery.updateMany({
    where: { id, lease_token: lease, status: "SENDING" },
    data: { status: "FAILED", last_error: message, lease_token: null, locked_until: null },
  });
}

/** Reserve by tenant/day/destination before export to prevent duplicate audit records and archive work. */
export async function scheduleTelegramBackups(now = new Date()) {
  const { day, time } = getTashkentParts(now);
  const configs = await prisma.telegramClientSettings.findMany({
    where: { backup_mode: { in: ["SHOP", "SUPERADMIN", "BOTH"] } },
    select: { client_id: true, chat_id: true, backup_mode: true, backup_time: true },
  });
  const bot = await prisma.telegramBotConfig.findUnique({ where: { id: 1 } });
  const due = configs.filter((settings) => validBackupTime(settings.backup_time) && time >= settings.backup_time);
  let scheduled = 0;
  let failed = 0;
  let skipped = 0;
  if (!usableBot(bot)) {
    const destinationsPerTenant = (mode: string) => (mode === "BOTH" ? 2 : 1);
    return {
      scheduled,
      failed,
      skipped: due.reduce((sum, settings) => sum + destinationsPerTenant(settings.backup_mode), 0),
    };
  }
  for (const settings of due) {
    const destinations: Array<["SHOP" | "SUPERADMIN", string]> = [];
    if (settings.backup_mode === "SHOP" || settings.backup_mode === "BOTH")
      destinations.push(["SHOP", normalizeChatId(settings.chat_id)]);
    if (settings.backup_mode === "SUPERADMIN" || settings.backup_mode === "BOTH")
      destinations.push(["SUPERADMIN", normalizeChatId(bot?.superadmin_chat_id)]);
    const availableDestinations = destinations.filter(([, chatId]) => Boolean(chatId));
    skipped += destinations.length - availableDestinations.length;
    if (!availableDestinations.length) continue;
    const actor = await prisma.user.findFirst({
      where: { client_id: settings.client_id, is_active: true, role: { in: ["ADMIN", "SUPER_ADMIN"] } },
      orderBy: { id: "asc" },
      select: { id: true },
    });
    for (const [destination, chatId] of availableDestinations) {
      const sourceId = `${day}:${destination}`;
      const reservation = await reserveBackup(settings.client_id, sourceId, chatId);
      if (!reservation) continue;
      const leaseToken = reservation.lease_token;
      if (!leaseToken) {
        failed++;
        continue;
      }
      if (!actor) {
        await failReservedBackup(
          reservation.id,
          leaseToken,
          "No active shop administrator is available for backup export",
        );
        failed++;
        continue;
      }
      let filePath: string | null = null;
      try {
        const archive = sealBackup(await exportTenant(settings.client_id, actor.id));
        const bytes = Buffer.byteLength(archive, "utf8");
        if (bytes > TELEGRAM_DOCUMENT_LIMIT) {
          await failReservedBackup(
            reservation.id,
            leaseToken,
            "Encrypted backup exceeds Telegram's 50 MiB document limit",
          );
          try {
            if (bot)
              await sendAdminMessage(
                bot,
                chatId,
                "Backup was not delivered: the encrypted archive exceeds Telegram's 50 MiB upload limit. No archive was sent.",
              );
          } catch {
            /* Terminal failure is persisted even when its explanatory notice cannot be sent. */
          }
          failed++;
          continue;
        }
        filePath = await writeArchive(archive);
        const attached = await prisma.telegramDelivery.updateMany({
          where: { id: reservation.id, lease_token: leaseToken, status: "SENDING" },
          data: { file_path: filePath, status: "PENDING", lease_token: null, locked_until: null },
        });
        if (!attached.count) await removeArchive(filePath);
        else scheduled++;
      } catch {
        await failReservedBackup(reservation.id, leaseToken, "Tenant backup export or archive preparation failed");
        await removeArchive(filePath);
        failed++;
      }
    }
  }
  return { scheduled, failed, skipped };
}

function safeApiError(error: unknown) {
  return error instanceof TelegramApiError ? error.message.slice(0, 500) : "Telegram delivery failed";
}

async function sendBackup(config: TelegramConfig, chatId: string, filePath: string | null) {
  if (!config.enabled || !config.token_ciphertext)
    throw new TelegramApiError("Telegram bot is not configured or active", false);
  if (!chatId) throw new TelegramApiError("Telegram destination is missing", false);
  const safePath = safeArchivePath(filePath);
  if (!safePath) throw new TelegramApiError("Backup archive path is missing or unsafe", false);
  let info;
  try {
    info = await lstat(safePath);
    if (!info.isFile() || info.isSymbolicLink() || (await realpath(safePath)) !== safePath)
      throw new Error("not a regular file");
  } catch {
    throw new TelegramApiError("Backup archive file is missing or unsafe", false);
  }
  if (info.size > TELEGRAM_DOCUMENT_LIMIT)
    throw new TelegramApiError("Encrypted backup exceeds Telegram's 50 MiB upload limit", false);
  let token: string;
  try {
    token = decryptTelegramBotToken(config.token_ciphertext);
  } catch {
    throw new TelegramApiError("Telegram bot credential could not be decrypted", false);
  }
  const bytes = await readFile(safePath);
  if (bytes.byteLength > TELEGRAM_DOCUMENT_LIMIT)
    throw new TelegramApiError("Encrypted backup exceeds Telegram's 50 MiB upload limit", false);
  const form = new FormData();
  form.append("chat_id", chatId);
  form.append("caption", "Encrypted EasyDebt tenant backup");
  form.append("document", new Blob([bytes], { type: "application/octet-stream" }), path.basename(safePath));
  await telegramCall(token, "sendDocument", form);
}

async function finishDelivery(
  where: { id: number; lease_token: string; status: string },
  status: "SENT" | "FAILED" | "CANCELLED",
  lastError: string | null = null,
) {
  return prisma.telegramDelivery.updateMany({
    where,
    data: {
      status,
      last_error: lastError,
      lease_token: null,
      locked_until: null,
      ...(status === "SENT" ? { sent_at: new Date() } : {}),
    },
  });
}

export function claimTelegramDeliveryQuery(token: string) {
  return Prisma.sql`UPDATE telegram_deliveries SET status='SENDING', lease_token=${token}::uuid,
    locked_until=NOW() + ${LEASE_SECONDS} * INTERVAL '1 second', attempts=attempts+1
    WHERE id=(SELECT id FROM telegram_deliveries
      WHERE (status='PENDING' AND available_at<=NOW()) OR (status='SENDING' AND locked_until<NOW())
      ORDER BY available_at, id FOR UPDATE SKIP LOCKED LIMIT 1)
    RETURNING id`;
}

/** Drain a bounded number of jobs; all state transitions are fenced by the per-claim UUID lease. */
export async function processTelegramDeliveries(limit = 20) {
  const deadline = Date.now() + 30_000;
  let processed = 0;
  while (processed < limit && Date.now() < deadline) {
    const leaseToken = randomUUID();
    const claimed = await prisma.$queryRaw<Array<{ id: number }>>(claimTelegramDeliveryQuery(leaseToken));
    if (!claimed.length) break;
    const id = claimed[0].id;
    const where = { id, lease_token: leaseToken, status: "SENDING" };
    const delivery = await prisma.telegramDelivery.findFirst({ where });
    if (!delivery) continue;
    processed++;
    if (delivery.attempts > MAX_ATTEMPTS) {
      const result = await finishDelivery(where, "FAILED", "Telegram delivery retry limit exhausted");
      if (result.count) await removeArchive(delivery.file_path);
      continue;
    }
    const config = await prisma.telegramBotConfig.findUnique({
      where: { id: 1 },
      select: { token_ciphertext: true, enabled: true, superadmin_chat_id: true },
    });
    try {
      if (!config) throw new TelegramApiError("Telegram bot configuration is missing", false);
      if (delivery.kind === "BACKUP") await sendBackup(config, delivery.chat_id, delivery.file_path);
      else await sendAdminMessage(config, delivery.chat_id, delivery.message);
      const result = await finishDelivery(where, "SENT");
      if (result.count) await removeArchive(delivery.file_path);
    } catch (error) {
      const permanent = error instanceof TelegramApiError && !error.retryable;
      const terminal = permanent || delivery.attempts >= MAX_ATTEMPTS;
      const errorMessage = safeApiError(error);
      if (delivery.kind === "BACKUP" && errorMessage.includes("50 MiB") && config) {
        try {
          await sendAdminMessage(
            config,
            delivery.chat_id,
            "Backup was not delivered: the encrypted archive exceeds Telegram's 50 MiB upload limit. No archive was sent.",
          );
        } catch {
          /* Persist terminal failure even if its explanatory notice cannot be delivered. */
        }
      }
      const result = terminal
        ? await finishDelivery(where, "FAILED", errorMessage)
        : await prisma.telegramDelivery.updateMany({
            where,
            data: {
              status: "PENDING",
              available_at: retryAt(delivery.attempts),
              last_error: errorMessage,
              lease_token: null,
              locked_until: null,
            },
          });
      if (terminal && result.count) await removeArchive(delivery.file_path);
    }
  }
  return processed;
}

export async function runTelegramCron() {
  const ingested = await ingestTelegramEvents();
  const backups = await scheduleTelegramBackups();
  const processed = await processTelegramDeliveries();
  const warnings = [
    ...(!ingested.botActive ? ["No active Telegram bot; event cursors and backup schedules were left pending."] : []),
    ...(ingested.skipped > 0
      ? [`Event ingestion skipped for ${ingested.skipped} shop(s) with no valid admin chat destination.`]
      : []),
    ...(backups.skipped > 0
      ? [`Backup scheduling skipped ${backups.skipped} destination(s) that are not configured.`]
      : []),
  ];
  return { ingested, backups, processed, warnings };
}
