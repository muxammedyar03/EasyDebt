import { hasPermission } from "@/lib/security/permission-access";
import { DebtorsTable } from "./_components/debtors-table";
import { SectionCard } from "../_components/section-card";
import { BadgeDollarSign, HandCoinsIcon, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { debtorService } from "@/lib/services/debtor.service";
import { domainToViewDebtor } from "@/lib/mappers";
import { parseDebtorListParams } from "@/lib/debtors/list-params";
import type { DebtorView } from "@/types/view";
import { debtService } from "@/lib/services/debt.service";
import { getSession } from "@/lib/auth";
import { requireClientId } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { RecentActions } from "../_home/recent-actions";
import { prisma } from "@/lib/prisma";
import { DebtorsViewTabs } from "./_components/debtors-view-tabs";
import { RatingsView } from "./_ratings/ratings-view";

// Ensure this page is always dynamic and not cached
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DebtorsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const t = await getTranslations("debtorsPage");
  const session = await getSession();
  if (!session) redirect("/auth/login");
  if (!(await hasPermission(session, "debtors.view"))) redirect("/unauthorized?need=debtors.view");
  const clientId = requireClientId(session);
  const params = await searchParams;
  const canRatings = await hasPermission(session, "customers.view");
  const view = params.view === "ratings" && canRatings ? "ratings" : "list";
  const canViewAudit = await hasPermission(session, "audit.view");
  if (view === "ratings") {
    return (
      <div className={canViewAudit ? "grid gap-6 2xl:grid-cols-[minmax(0,1fr)_380px]" : ""}>
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold">{t("title")}</h1>
            <DebtorsViewTabs view="ratings" canRatings />
          </div>
          <RatingsView clientId={clientId} params={params} />
        </div>
        {canViewAudit && (
          <aside className="hidden 2xl:block">
            <RecentActions />
          </aside>
        )}
      </div>
    );
  }
  const page = Number(params.page) || 1;
  const limit = Number(params.limit) || 10;
  const debtLimit = await debtService.debtLimit(clientId);
  const { filters, sortBy, sortOrder } = parseDebtorListParams(params, debtLimit);

  const debtorsFromService = await debtorService.findMany(clientId, filters, { page, limit, sortBy, sortOrder });

  const debtorViews: DebtorView[] = debtorsFromService.data.map((debtor) => domainToViewDebtor(debtor));
  const totalDebt = await debtorService.debtorsTotalDebt(clientId);
  const totalPayments = await debtorService.debtorsTotalPayments(clientId);
  // Every tag used in this shop, for the tag filter and the bulk tag dialog.
  const tagRows = await prisma.$queryRaw<Array<{ tag: string }>>`
    SELECT DISTINCT unnest(tags) AS tag FROM debtors WHERE client_id = ${clientId} ORDER BY tag LIMIT 200`;

  return (
    <div className={canViewAudit ? "grid gap-6 2xl:grid-cols-[minmax(0,1fr)_380px]" : ""}>
      <div className="@container/main flex flex-col gap-4 md:gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{t("title")}</h1>
          </div>
          <DebtorsViewTabs view="list" canRatings={canRatings} />
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 lg:gap-6 2xl:grid-cols-4">
          <SectionCard
            title={t("totalDebtors")}
            count={debtorsFromService.total}
            color="text-indigo-600"
            icon={<Users className="!size-4" />}
          />
          <SectionCard
            title={t("totalDebt")}
            defaultVisible
            amount={totalDebt}
            icon={<BadgeDollarSign className="!h-4 !w-4" />}
          />
          <SectionCard
            title={t("totalPayments")}
            defaultVisible
            color="text-green-600"
            amount={totalPayments}
            icon={<HandCoinsIcon className="!h-4 !w-4" />}
          />
        </div>

        <DebtorsTable
          debtors={debtorViews}
          totalPages={debtorsFromService.totalPages}
          currentPage={debtorsFromService.page}
          debtLimit={debtLimit}
          isSuperAdmin={session.role === "SUPER_ADMIN"}
          knownTags={tagRows.map((row) => row.tag)}
        />
      </div>
      {canViewAudit && (
        <aside className="hidden 2xl:block">
          <RecentActions />
        </aside>
      )}
    </div>
  );
}
