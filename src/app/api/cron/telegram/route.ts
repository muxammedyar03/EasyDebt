import { NextRequest, NextResponse } from "next/server";
import { verifyCronAuth } from "@/lib/cron-auth";
import { runTelegramCron } from "@/lib/telegram/outbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const auth = verifyCronAuth(request);
  if (!auth.authorized) return auth.error;
  try {
    return NextResponse.json({ success: true, ...(await runTelegramCron()) });
  } catch {
    // Do not log exception objects: Telegram request URLs contain the bot token.
    return NextResponse.json(
      { error: "Telegram cron processing failed; pending deliveries will be retried" },
      { status: 500 },
    );
  }
}
