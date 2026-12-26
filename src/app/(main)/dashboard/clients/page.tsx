import { hasPermission } from "@/lib/security/permission-access";
import { TenantBackupPanel } from "./_components/tenant-backup-panel";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { CreateClientDialog } from "@/app/(main)/dashboard/users/_components/create-client-dialog";
import { CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { subscriptionState } from "@/lib/billing/subscription-state";

import { ClientsList } from "./_components/clients-list";

export default async function ClientsPage() {
  const t = await getTranslations("clients");
  const session = await getSession();

  if (!session || !(await hasPermission(session, "clients.view"))) {
    redirect("/unauthorized");
  }

  const clients = await prisma.client.findMany({
    orderBy: { created_at: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      is_active: true,
      created_at: true,
      _count: { select: { users: true, debtors: true } },
      parent_client: { select: { name: true } },
      subscription: { select: { plan: true, status: true, trial_ends_at: true, current_period_end: true } },
    },
  });

  const rows = clients.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    is_active: c.is_active,
    created_at: c.created_at.toISOString(),
    users_count: c._count.users,
    debtors_count: c._count.debtors,
    parent_name: c.parent_client?.name ?? null,
    subscription: c.subscription
      ? {
          plan: c.subscription.plan,
          status: c.subscription.status,
          ends_at:
            (c.subscription.status === "TRIAL"
              ? c.subscription.trial_ends_at
              : c.subscription.current_period_end
            )?.toISOString() ?? null,
          kind: subscriptionState(c.subscription).kind,
        }
      : null,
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
        <ClientsList clients={rows} currentClientId={session.clientId} />
      </div>
    </div>
  );
}
