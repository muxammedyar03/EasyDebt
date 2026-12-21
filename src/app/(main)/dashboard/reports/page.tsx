import { hasPermission } from "@/lib/security/permission-access";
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
import { debtService } from "@/lib/services/debt.service";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session) redirect("/auth/login");
  if (!(await hasPermission(session, "reports.view"))) redirect("/unauthorized");
  const clientId = requireClientId(session);
  let query;
  try {
    query = parseReportQuery(await searchParams);
  } catch {
    notFound();
  }
  const t = await getTranslations("reports");
  const period = reportPeriod(query);
  const weekly = trailingPeriods(companyDay().toISOString().slice(0, 10), 7);
  const [report, debtLimit, periodComparison, weeklyComparison] = await Promise.all([
    reportsService.getDashboardReport(clientId, query),
    debtService.debtLimit(clientId),
    debtorReportService.compare(clientId, period, previousPeriod(query.range, period.from, period.to)),
    debtorReportService.compare(clientId, weekly.current, weekly.previous),
  ]);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("debtsAndPayments")}</h1>
        <p className="text-muted-foreground text-sm">{t("debtsPaymentsList")}</p>
      </header>
      <DebtOverviewSection period={periodComparison} weekly={weeklyComparison} />
      <CashClient report={report} debtLimit={debtLimit} />
    </div>
  );
}
