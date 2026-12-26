import { NextResponse } from "next/server";
import { withSecret } from "@/lib/security/guard";
import { processPushDeliveries } from "@/lib/push/outbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const POST = withSecret("CRON_SECRET", async () => {
  try {
    return NextResponse.json({ success: true, processed: await processPushDeliveries() });
  } catch (error) {
    console.error("[push-deliveries] Worker failed:", error);
    return NextResponse.json({ error: "Push worker failed; leased jobs will be retried" }, { status: 500 });
  }
});
