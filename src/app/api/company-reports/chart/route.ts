import { NextResponse } from "next/server";

import { getApiErrorMessage } from "@/lib/errors";
import type { ChartPeriod } from "@/lib/period-date-range";
import type { CompanyChartMetric } from "@/types/domain/company-daily-snapshot.domain";
import { companyDailySnapshotService } from "@/lib/services/company-daily-snapshot.service";
import { withApi } from "@/lib/security/guard";

const PERIODS = new Set<ChartPeriod>(["week", "3months", "year"]);
const METRICS = new Set<CompanyChartMetric>(["debt", "payments"]);

export const GET = withApi({ permission: "company-reports.view" }, async (request, { clientId }) => {
  try {
    const sp = request.nextUrl.searchParams;
    const periodRaw = sp.get("period") || "week";
    const typeRaw = sp.get("type") || "debt";
    const period = PERIODS.has(periodRaw as ChartPeriod) ? (periodRaw as ChartPeriod) : "week";
    const type = METRICS.has(typeRaw as CompanyChartMetric) ? (typeRaw as CompanyChartMetric) : "debt";

    const points = await companyDailySnapshotService.getOverviewChartSeries(clientId, period, type);
    return NextResponse.json({ period, type, points });
  } catch (error) {
    console.error("Error fetching company chart:", error);
    return NextResponse.json({ error: getApiErrorMessage(error) }, { status: 500 });
  }
});
