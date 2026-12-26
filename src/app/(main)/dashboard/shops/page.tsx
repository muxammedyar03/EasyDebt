import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { getSubscriptionState } from "@/lib/billing/subscription";
import { hasPermission } from "@/lib/security/permission-access";
import { listAccountShops, managedAccountFor } from "@/lib/shops/account-shops";

import { ShopsClient } from "./_components/shops-client";

export default async function ShopsPage() {
  const session = await getSession();
  if (!session || !(await hasPermission(session, "shops.view"))) redirect("/unauthorized");
  const t = await getTranslations("shops");
  const rootId = await managedAccountFor(session);

  if (rootId === null) {
    return (
      <div className="space-y-2">
        <CardTitle>{t("pageTitle")}</CardTitle>
        <p className="text-muted-foreground text-sm">{t("errors.notOwner")}</p>
      </div>
    );
  }

  const [shops, state, canManage, canBill] = await Promise.all([
    listAccountShops(rootId),
    getSubscriptionState(rootId),
    hasPermission(session, "shops.manage"),
    hasPermission(session, "billing.view"),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <CardTitle>{t("pageTitle")}</CardTitle>
        <p className="text-muted-foreground mt-2 text-sm">{t("pageSubtitle")}</p>
      </div>
      <ShopsClient
        shops={shops}
        currentClientId={session.clientId}
        maxShops={state.limits.maxShops}
        canManage={canManage}
        canWrite={state.canWrite}
        canOpenBilling={canBill}
      />
    </div>
  );
}
