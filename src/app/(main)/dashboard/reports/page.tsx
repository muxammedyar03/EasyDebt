import { hasPermission } from "@/lib/security/permission-access";
import { settingsRepository } from "@/entities/settings/api/settings.repository";
import { getSession } from "@/lib/auth";
import { requireClientId } from "@/lib/tenant";
import { redirect, notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { reportsService } from "@/lib/services/reports.service";
import { debtorReportService } from "@/lib/services/debtor-report.service";
import { parseReportQuery, reportPeriod } from "@/lib/report-query";
import { previousPeriod, trailingPeriods } from "@/lib/reports/debt-comparison";
import { companyDay } from "@/lib/company-report-date";
import { DebtOverviewSection } from "./_components/debt-overview-section";
import CashClient from "./_components/cash-client";
import { PeriodControls } from "./_components/period-controls";
import { debtService } from "@/lib/services/debt.service";
import { Button } from "@/components/ui/button";
import { FileSpreadsheet } from "lucide-react";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session) redirect("/auth/login");
  if (!(await hasPermission(session, "reports.view"))) redirect("/unauthorized?need=reports.view");
  const clientId = requireClientId(session);
  const { currency, timeZone } = await settingsRepository.getShopLocale(clientId);
  let query;
  try {
    query = parseReportQuery(await searchParams, timeZone);
  } catch {
    notFound();
  }
  const t = await getTranslations("reports");
  const period = reportPeriod(query, timeZone);
  const weekly = trailingPeriods(companyDay(new Date(), timeZone).toISOString().slice(0, 10), 7);
  const [report, debtLimit, periodComparison, weeklyComparison] = await Promise.all([
    reportsService.getDashboardReport(clientId, query, timeZone),
    debtService.debtLimit(clientId),
    debtorReportService.compare(clientId, period, previousPeriod(query.range, period.from, period.to), timeZone),
    debtorReportService.compare(clientId, weekly.current, weekly.previous, timeZone),
  ]);

  return (
    <div className="space-y-6">
      <header className="flex justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">{t("debtsAndPayments")}</h1>
          <p className="text-muted-foreground text-sm">{t("debtsPaymentsList")}</p>
        </div>
        <div className="flex flex-1 justify-end">
          <Button asChild variant="outline" className="px-4 py-3">
            <a href={`/api/reports/export?${new URLSearchParams({ date: query.date, range: query.range })}`}>
              <FileSpreadsheet className="mr-1 size-5 text-green-500" />
              {t("exportExcel")}
            </a>
          </Button>
        </div>
      </header>

      <PeriodControls date={query.date} range={query.range} timeZone={timeZone} />

      <DebtOverviewSection period={periodComparison} weekly={weeklyComparison} currency={currency} />
      <CashClient report={report} debtLimit={debtLimit} />
    </div>
  );
}
