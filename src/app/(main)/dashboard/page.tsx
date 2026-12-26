import { hasPermission } from "@/lib/security/permission-access";
import { ChartAreaInteractive } from "./_home/chart-area-interactive";
import { DataTable } from "./_home/data-table";
import { SectionCards } from "./_home/section-cards";
import { debtorService } from "@/lib/services/debtor.service";
import { debtService } from "@/lib/services/debt.service";
import { paymentService } from "@/lib/services/payment.service";
import { paymentReminderService } from "@/lib/services/payment-reminder.service";
import { domainToViewDebtor } from "@/lib/mappers";
import { getSession } from "@/lib/auth";
import { requireClientId } from "@/lib/tenant";
import { settingsRepository } from "@/entities/settings/api";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { RatingDonut } from "./_home/rating-donut";
import { RecentActions } from "./_home/recent-actions";
import { TodayWidget } from "./_home/today-widget";
import { getTodayItems } from "@/lib/services/today.service";

// Ensure this page is always rendered dynamically so changes to is_overdue are reflected immediately
export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Initial debtor list size for dashboard default; full list with server pagination at /dashboard/debtors (Task 4.1a). */
const DASHBOARD_DEFAULT_DEBTOR_LIMIT = 100;

export default async function Page() {
  const session = await getSession();
  if (!session) redirect("/auth/login");
  if (!(await hasPermission(session, "dashboard.view"))) redirect("/unauthorized?need=dashboard.view");
  const clientId = requireClientId(session);
  const canViewAudit = await hasPermission(session, "audit.view");
  const tHome = await getTranslations("home");

  const canSeeDebtors = await hasPermission(session, "debtors.view");
  const [debtorsRaw, stats, debtLimit, chartData, remindersMap, debtorEntryMode, today] = await Promise.all([
    debtorService.findMany(clientId, undefined, { page: 1, limit: DASHBOARD_DEFAULT_DEBTOR_LIMIT }),
    debtorService.getStats(clientId),
    debtService.debtLimit(clientId),
    paymentService.getPaymentsChartData(clientId),
    paymentReminderService.getActiveRemindersByDebtor(clientId),
    settingsRepository.getDebtorEntryMode(clientId),
    canSeeDebtors ? getTodayItems(clientId) : Promise.resolve(null),
  ]);

  // Convert DebtorDomain[] to DebtorView[] and add reminder info
  const debtorViews = debtorsRaw.data.map((debtor) => {
    const view = domainToViewDebtor(debtor);
    const reminder = remindersMap.get(debtor.id);
    if (reminder) {
      view.nextReminder = {
        id: reminder.id,
        reminderAt: reminder.reminderAt,
        status: reminder.status as "PENDING" | "NOTIFIED",
        note: reminder.note,
      };
    }
    return view;
  });

  return (
    <div
      className={
        canViewAudit
          ? "grid gap-6 2xl:grid-cols-[minmax(0,1fr)_380px] [[data-ui=v2]_&]:xl:grid-cols-[minmax(0,1fr)_320px] [[data-ui=v2]_&]:2xl:grid-cols-[minmax(0,1fr)_320px]"
          : "flex flex-col gap-6"
      }
    >
      {/* <header className={canViewAudit ? "2xl:col-span-full" : undefined}>
        <h1 className="text-2xl font-semibold tracking-tight">{tHome("title")}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{tHome("description")}</p>
      </header> */}
      <div className="@container/main flex min-w-0 flex-col gap-4 md:gap-6">
        <DataTable
          data={debtorViews}
          debtLimit={debtLimit}
          debtorEntryMode={debtorEntryMode}
          clientId={clientId}
          isSuperAdmin={session.role === "SUPER_ADMIN"}
        />

        {/* Statistics cards, with today's to-do list next to them on wide screens */}
        <div className={today ? "grid gap-4 xl:grid-cols-[minmax(0,1fr)]" : undefined}>
          <SectionCards stats={stats} />
          {today && <TodayWidget items={today.items} total={today.total} />}
        </div>

        {/* Chart */}
        <div className="grid gap-4 [[data-ui=v2]_&]:xl:grid-cols-[1.3fr_1fr]">
          <ChartAreaInteractive chartData={chartData} />
          {/* v2 only: rating split of the loaded debtors (ratings are already computed per row) */}
          <div className="hidden [[data-ui=v2]_&]:block">
            <RatingDonut ratings={debtorViews.map((d) => d.rating)} total={debtorsRaw.total} />
          </div>
        </div>

        {/* v2 only, phones (below md): recent actions as the last block. From md up the header drawer or side panel shows them. */}
        {canViewAudit && (
          <div className="hidden [[data-ui=v2]_&]:block [[data-ui=v2]_&]:md:hidden">
            <RecentActions />
          </div>
        )}
      </div>
      {canViewAudit && (
        <aside className="hidden 2xl:block [[data-ui=v2]_&]:xl:block">
          <RecentActions />
        </aside>
      )}
    </div>
  );
}
