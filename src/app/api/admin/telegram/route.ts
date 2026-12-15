import { NextRequest, NextResponse } from "next/server";

import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptTelegramBotToken } from "@/lib/telegram/crypto";
import { validateTelegramBotToken } from "@/lib/telegram/admin-api";
import { TELEGRAM_EVENT_TYPES, telegramBotConfigSchema } from "@/lib/telegram/admin-config";

const forbiddenResponse = (status: 401 | 403) =>
  NextResponse.json({ error: status === 401 ? "Tizimga kirish talab qilinadi" : "Faqat superadmin uchun" }, { status });

async function authorize() {
  const session = await getSession();
  if (!session) return { session: null, response: forbiddenResponse(401) } as const;
  if (session.role !== "SUPER_ADMIN") return { session: null, response: forbiddenResponse(403) } as const;
  return { session, response: null } as const;
}

function safeEventTypes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is (typeof TELEGRAM_EVENT_TYPES)[number] =>
    TELEGRAM_EVENT_TYPES.includes(item as (typeof TELEGRAM_EVENT_TYPES)[number]),
  );
}

export async function GET() {
  const auth = await authorize();
  if (auth.response) return auth.response;

  try {
    const [config, clients, settings] = await Promise.all([
      prisma.telegramBotConfig.findUnique({
        where: { id: 1 },
        select: {
          token_ciphertext: true,
          bot_username: true,
          superadmin_chat_id: true,
          enabled: true,
          updated_at: true,
        },
      }),
      prisma.client.findMany({
        orderBy: { created_at: "asc" },
        select: { id: true, name: true, is_active: true },
      }),
      prisma.telegramClientSettings.findMany({
        select: { client_id: true, chat_id: true, event_types: true, backup_mode: true, backup_time: true },
      }),
    ]);
    const byClientId = new Map(settings.map((item) => [item.client_id, item]));

    return NextResponse.json({
      bot: {
        configured: Boolean(config?.token_ciphertext),
        botUsername: config?.bot_username ?? null,
        superadminChatId: config?.superadmin_chat_id ?? "",
        enabled: config?.enabled ?? false,
        updatedAt: config?.updated_at ?? null,
      },
      clients: clients.map((client) => {
        const setting = byClientId.get(client.id);
        return {
          clientId: client.id,
          name: client.name,
          active: client.is_active,
          chatId: setting?.chat_id ?? "",
          eventTypes: safeEventTypes(setting?.event_types),
          backupMode: setting?.backup_mode ?? "OFF",
          backupTime: setting?.backup_time ?? "02:00",
        };
      }),
    });
  } catch {
    return NextResponse.json({ error: "Telegram sozlamalarini yuklab bo‘lmadi" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = await authorize();
  if (auth.response) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "So‘rov JSON formatida bo‘lishi kerak" }, { status: 400 });
  }
  const parsed = telegramBotConfigSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Kiritilgan sozlamalarni tekshiring" }, { status: 400 });

  try {
    const input = parsed.data;
    const existing = await prisma.telegramBotConfig.findUnique({
      where: { id: 1 },
      select: { token_ciphertext: true, bot_username: true, superadmin_chat_id: true, enabled: true },
    });
    const newToken = input.token?.trim() ?? "";
    let encryptedToken: string | null | undefined;
    let botUsername: string | null | undefined;

    if (input.deleteToken) {
      encryptedToken = null;
      botUsername = null;
    } else if (newToken) {
      const validation = await validateTelegramBotToken(newToken);
      if (!validation.valid) {
        return NextResponse.json(
          { error: "Bot token yaroqsiz yoki Telegram bilan tekshirib bo‘lmadi" },
          { status: 400 },
        );
      }
      encryptedToken = encryptTelegramBotToken(newToken);
      botUsername = validation.username;
    }

    const willHaveToken = input.deleteToken ? false : Boolean(newToken || existing?.token_ciphertext);
    if (input.enabled === true && !willHaveToken) {
      return NextResponse.json({ error: "Botni yoqish uchun avval yaroqli tokenni sozlang" }, { status: 400 });
    }
    const superadminChatId =
      input.superadminChatId === undefined ? (existing?.superadmin_chat_id ?? null) : input.superadminChatId;
    const enabled = input.deleteToken ? false : (input.enabled ?? existing?.enabled ?? false);
    const saved = await prisma.telegramBotConfig.upsert({
      where: { id: 1 },
      create: {
        id: 1,
        token_ciphertext: encryptedToken ?? null,
        bot_username: botUsername ?? null,
        superadmin_chat_id: superadminChatId,
        enabled,
        updated_by: auth.session.userId,
      },
      update: {
        ...(encryptedToken !== undefined ? { token_ciphertext: encryptedToken } : {}),
        ...(botUsername !== undefined ? { bot_username: botUsername } : {}),
        superadmin_chat_id: superadminChatId,
        enabled,
        updated_by: auth.session.userId,
      },
      select: { token_ciphertext: true, bot_username: true, superadmin_chat_id: true, enabled: true, updated_at: true },
    });

    return NextResponse.json({
      bot: {
        configured: Boolean(saved.token_ciphertext),
        botUsername: saved.bot_username,
        superadminChatId: saved.superadmin_chat_id ?? "",
        enabled: saved.enabled,
        updatedAt: saved.updated_at,
      },
    });
  } catch {
    return NextResponse.json({ error: "Telegram sozlamasini saqlab bo‘lmadi" }, { status: 500 });
  }
}
