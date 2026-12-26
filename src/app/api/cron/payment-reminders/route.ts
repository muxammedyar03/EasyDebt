import { NextResponse } from "next/server";
import { checkPaymentReminders } from "@/lib/crons";
import { withSecret } from "@/lib/security/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

/**
 * GET /api/cron/payment-reminders
 * Cron job to check and process due payment reminders
 *
 * Auth: Authorization: Bearer CRON_SECRET
 */
export const GET = withSecret("CRON_SECRET", async () => {
  try {
    const count = await checkPaymentReminders();

    return NextResponse.json({
      success: true,
      message: `${count} ta to'lov eslatmasi qayta ishlandi`,
      count,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error checking payment reminders:", error);
    return NextResponse.json({ error: "Serverda xatolik yuz berdi" }, { status: 500 });
  }
});
