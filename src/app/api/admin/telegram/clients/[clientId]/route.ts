import { NextRequest, NextResponse } from "next/server";

import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  isValidTelegramChatId,
  parseTelegramClientId,
  telegramClientSettingsSchema,
} from "@/lib/telegram/admin-config";

export async function PUT(request: NextRequest, context: { params: Promise<{ clientId: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Tizimga kirish talab qilinadi" }, { status: 401 });
  if (session.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Faqat superadmin uchun" }, { status: 403 });

  const { clientId: rawClientId } = await context.params;
  const clientId = parseTelegramClientId(rawClientId);
  if (!clientId) return NextResponse.json({ error: "Do‘kon identifikatori yaroqsiz" }, { status: 400 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "So‘rov JSON formatida bo‘lishi kerak" }, { status: 400 });
  }
  const parsed = telegramClientSettingsSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: "Chat ID, hodisalar yoki zaxira sozlamalarini tekshiring" }, { status: 400 });

  try {
    const client = await prisma.client.findUnique({ where: { id: clientId }, select: { id: true } });
    if (!client) return NextResponse.json({ error: "Do‘kon topilmadi" }, { status: 404 });

    const needsSuperadminChat = parsed.data.backupMode === "SUPERADMIN" || parsed.data.backupMode === "BOTH";
    if (needsSuperadminChat) {
      const config = await prisma.telegramBotConfig.findUnique({
        where: { id: 1 },
        select: { superadmin_chat_id: true },
      });
      if (!config?.superadmin_chat_id || !isValidTelegramChatId(config.superadmin_chat_id)) {
        return NextResponse.json(
          { error: "Ushbu zaxira rejimi uchun avval yaroqli superadmin chat ID sini kiriting" },
          { status: 400 },
        );
      }
    }

    const currentSettings = await prisma.telegramClientSettings.findUnique({
      where: { client_id: clientId },
      select: { id: true },
    });
    let initialCursors = { last_audit_id: 0, last_notification_id: 0 };
    if (!currentSettings) {
      const [audits, notifications] = await Promise.all([
        prisma.auditLog.aggregate({ where: { client_id: clientId }, _max: { id: true } }),
        prisma.notification.aggregate({ where: { client_id: clientId }, _max: { id: true } }),
      ]);
      initialCursors = {
        last_audit_id: audits._max.id ?? 0,
        last_notification_id: notifications._max.id ?? 0,
      };
    }

    const saved = await prisma.telegramClientSettings.upsert({
      where: { client_id: clientId },
      create: {
        client_id: clientId,
        chat_id: parsed.data.chatId,
        event_types: parsed.data.eventTypes,
        backup_mode: parsed.data.backupMode,
        backup_time: parsed.data.backupTime,
        ...initialCursors,
      },
      update: {
        chat_id: parsed.data.chatId,
        event_types: parsed.data.eventTypes,
        backup_mode: parsed.data.backupMode,
        backup_time: parsed.data.backupTime,
      },
      select: { client_id: true, chat_id: true, event_types: true, backup_mode: true, backup_time: true },
    });

    return NextResponse.json({
      settings: {
        clientId: saved.client_id,
        chatId: saved.chat_id ?? "",
        eventTypes: parsed.data.eventTypes,
        backupMode: saved.backup_mode,
        backupTime: saved.backup_time,
      },
    });
  } catch {
    return NextResponse.json({ error: "Do‘kon Telegram sozlamalarini saqlab bo‘lmadi" }, { status: 500 });
  }
}
