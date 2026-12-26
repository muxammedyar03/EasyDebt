import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { listSubscriptionRequests } from "@/lib/billing/request-list";
import { hasPermission } from "@/lib/security/permission-access";

import { RequestsAdmin } from "./_components/requests-admin";

export default async function SubscriptionRequestsPage() {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN" || !(await hasPermission(session, "plans.view")))
    redirect("/unauthorized");
  const [t, requests, canManage] = await Promise.all([
    getTranslations("subscriptionRequests"),
    listSubscriptionRequests(),
    hasPermission(session, "plans.manage"),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <CardTitle>{t("pageTitle")}</CardTitle>
        <p className="text-muted-foreground mt-2 text-sm">{t("pageSubtitle")}</p>
      </div>
      <RequestsAdmin requests={requests} canManage={canManage} />
    </div>
  );
}
