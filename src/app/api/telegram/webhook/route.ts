import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { isTelegramConfigured } from "@/lib/telegram/bot-api";
import { handleTelegramUpdate, type TelegramUpdate } from "@/lib/telegram/link";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function secretMatches(received: string | null): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!expected || !received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Telegram calls this for every message to the bot (webhook mode). Only requests carrying the secret set
 * with setWebhook are accepted.
 */
export async function POST(req: NextRequest) {
  if (!isTelegramConfigured()) return NextResponse.json({ error: "Telegram is not configured" }, { status: 404 });
  if (!secretMatches(req.headers.get("x-telegram-bot-api-secret-token")))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const update = (await req.json()) as TelegramUpdate;
    await handleTelegramUpdate(update);
  } catch (error) {
    // Answer 200 anyway: Telegram would otherwise resend the same update forever.
    console.error("[telegram/webhook] update failed:", error);
  }
  return NextResponse.json({ ok: true });
}
