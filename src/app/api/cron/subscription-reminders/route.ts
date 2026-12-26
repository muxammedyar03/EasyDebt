import { NextRequest, NextResponse } from "next/server";

import { sendSubscriptionReminders } from "@/lib/billing/reminders";
import { verifyCronAuth } from "@/lib/cron-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Hourly: "subscription ends in 3 days / 1 day / has ended" notices (in the app and on Telegram). */
async function run(request: NextRequest) {
  const auth = verifyCronAuth(request);
  if (!auth.authorized) return auth.error;
  try {
    return NextResponse.json({ success: true, sent: await sendSubscriptionReminders() });
  } catch (error) {
    console.error("[cron/subscription-reminders] failed:", error);
    return NextResponse.json({ error: "Reminder job failed" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
