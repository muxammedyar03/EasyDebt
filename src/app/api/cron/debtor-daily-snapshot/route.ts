import { NextRequest, NextResponse } from "next/server";
import { verifyCronAuth } from "@/lib/cron-auth";
import { prisma } from "@/lib/prisma";
import { settingsRepository } from "@/entities/settings/api/settings.repository";
import { debtorReportService } from "@/lib/services/debtor-report.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

/**
 * GET /api/cron/debtor-daily-snapshot
 * Records today's total debt of every active shop and fills missing past days. Run once a day.
 */
export async function GET(request: NextRequest) {
  const auth = verifyCronAuth(request);
  if (!auth.authorized) {
    return auth.error;
  }

  try {
    const clients = await prisma.client.findMany({ where: { is_active: true }, select: { id: true } });
    let processed = 0;
    const failed: number[] = [];
    for (const client of clients) {
      try {
        const timeZone = await settingsRepository.getTimeZone(client.id);
        await debtorReportService.refreshSnapshots(client.id, new Date(), timeZone);
        processed++;
      } catch (error) {
        console.error(`[cron/debtor-daily-snapshot] client ${client.id} failed:`, error);
        failed.push(client.id);
      }
    }
    return NextResponse.json({ success: failed.length === 0, processed, failed });
  } catch (error) {
    console.error("Error refreshing debtor daily snapshots:", error);
    return NextResponse.json({ error: "Serverda xatolik yuz berdi" }, { status: 500 });
  }
}
