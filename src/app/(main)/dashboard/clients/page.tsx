import { hasPermission } from "@/lib/security/permission-access";
import { TenantBackupPanel } from "./_components/tenant-backup-panel";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { CreateClientDialog } from "@/app/(main)/dashboard/users/_components/create-client-dialog";
import { CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import { ClientsList } from "./_components/clients-list";

export default async function ClientsPage() {
  const t = await getTranslations("clients");
  const session = await getSession();

  if (!session || !(await hasPermission(session, "clients.view"))) {
    redirect("/unauthorized?need=clients.view");
  }

  const clients = await prisma.client.findMany({
    orderBy: { created_at: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      is_active: true,
      paid_until: true,
      created_at: true,
      _count: { select: { users: true, debtors: true } },
    },
  });

  // Last recorded action per shop, and new debtors per month over the last 6 months.
  const [activity, growth] = await Promise.all([
    prisma.auditLog.groupBy({ by: ["client_id"], _max: { created_at: true } }),
    prisma.$queryRaw<Array<{ client_id: number; month: Date; count: number }>>`
      SELECT client_id, date_trunc('month', created_at) AS month, COUNT(*)::int AS count
      FROM debtors
      WHERE created_at >= date_trunc('month', NOW()) - INTERVAL '5 months'
      GROUP BY client_id, month`,
  ]);
  const lastActivity = new Map(activity.map((row) => [row.client_id, row._max.created_at]));
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1));
    return d.toISOString().slice(0, 7);
  });
  const growthByClient = new Map<number, number[]>();
  for (const row of growth) {
    const series = growthByClient.get(row.client_id) ?? months.map(() => 0);
    const index = months.indexOf(new Date(row.month).toISOString().slice(0, 7));
    if (index >= 0) series[index] = Number(row.count);
    growthByClient.set(row.client_id, series);
  }

  const rows = clients.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    is_active: c.is_active,
    created_at: c.created_at.toISOString(),
    users_count: c._count.users,
    debtors_count: c._count.debtors,
    paid_until: c.paid_until ? c.paid_until.toISOString().slice(0, 10) : null,
    last_activity_at: lastActivity.get(c.id)?.toISOString() ?? null,
    new_debtors_by_month: growthByClient.get(c.id) ?? months.map(() => 0),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-row items-center justify-between space-y-0 pb-4">
        <div>
          <CardTitle>{t("pageTitle")}</CardTitle>
          <p className="text-muted-foreground mt-2 text-sm">{t("pageSubtitle")}</p>
        </div>
        <CreateClientDialog />
      </div>
      <TenantBackupPanel key={session.clientId} clientId={session.clientId} />
      <div className="rounded-md border">
        <ClientsList clients={rows} currentClientId={session.clientId} months={months} />
      </div>
    </div>
  );
}
