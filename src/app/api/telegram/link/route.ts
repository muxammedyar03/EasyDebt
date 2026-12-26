import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isTelegramConfigured } from "@/lib/telegram/bot-api";
import { createTelegramLink } from "@/lib/telegram/link";
import { pollTelegramUpdates } from "@/lib/telegram/outbox";

export const dynamic = "force-dynamic";

/** Whether the signed-in user's Telegram is linked. */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // In polling mode nothing else reads the bot's updates between cron runs; read them now so the
  // page that waits for the link sees it right away.
  await pollTelegramUpdates().catch((error) => console.error("[telegram] poll failed:", error));
  const link = await prisma.telegramLink.findUnique({
    where: { user_id: session.userId },
    select: { tg_username: true, tg_first_name: true, linked_at: true },
  });
  return NextResponse.json({ configured: isTelegramConfigured(), linked: Boolean(link), link });
}

/** A one-time t.me deep link that binds the user's Telegram chat when they press Start. */
export async function POST() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isTelegramConfigured()) return NextResponse.json({ error: "notConfigured" }, { status: 503 });
  const link = await createTelegramLink(session.userId);
  if (!link) return NextResponse.json({ error: "notConfigured" }, { status: 503 });
  return NextResponse.json({ url: link.url, expiresAt: link.expiresAt.toISOString() });
}

/** Stops Telegram notifications for the signed-in user. */
export async function DELETE() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await prisma.telegramLink.deleteMany({ where: { user_id: session.userId } });
  return NextResponse.json({ ok: true });
}
