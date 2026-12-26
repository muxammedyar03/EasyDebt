import { NextRequest, NextResponse } from "next/server";

import { verifyCronAuth } from "@/lib/cron-auth";
import { pollTelegramUpdates, processTelegramMessages } from "@/lib/telegram/outbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Every minute: read bot updates (polling mode only) and send queued Telegram messages. */
async function run(request: NextRequest) {
  const auth = verifyCronAuth(request);
  if (!auth.authorized) return auth.error;
  try {
    const updates = await pollTelegramUpdates();
    const sent = await processTelegramMessages();
    return NextResponse.json({ success: true, updates, processed: sent });
  } catch (error) {
    console.error("[cron/telegram] failed:", error);
    return NextResponse.json({ error: "Telegram worker failed; messages will be retried" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
