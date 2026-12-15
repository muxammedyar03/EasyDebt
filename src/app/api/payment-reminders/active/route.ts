import { hasPermission } from "@/lib/security/permission-access";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { requireClientId } from "@/lib/tenant";
import { paymentReminderService } from "@/lib/services/payment-reminder.service";

/**
 * GET /api/payment-reminders/active?debtor_id=...
 * Look up an active reminder independently of paginated reminder history.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (session && !(await hasPermission(session, "reminders.view")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
    if (!session) {
      return NextResponse.json({ error: "Avtorizatsiya talab qilinadi" }, { status: 401 });
    }

    const clientId = requireClientId(session);
    const debtorIdValue = new URL(request.url).searchParams.get("debtor_id");
    const debtorId = Number(debtorIdValue);
    if (!debtorIdValue || !Number.isInteger(debtorId) || debtorId <= 0) {
      return NextResponse.json({ error: "Qarzdor ID noto'g'ri" }, { status: 400 });
    }

    const activeReminder = await paymentReminderService.getActiveReminderForDebtor(clientId, debtorId);
    return NextResponse.json({ data: activeReminder });
  } catch (error) {
    console.error("Error fetching active payment reminder:", error);
    return NextResponse.json({ error: "Serverda xatolik yuz berdi" }, { status: 500 });
  }
}
