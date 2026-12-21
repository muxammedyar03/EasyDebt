import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { getBillingOverview } from "@/lib/billing/billing-overview";
import { getActivePaymentProvider } from "@/lib/billing/providers";
import { hasPermission } from "@/lib/security/permission-access";

import { BillingClient } from "./_components/billing-client";

export default async function BillingPage() {
  const session = await getSession();
  if (!session || !(await hasPermission(session, "billing.view"))) redirect("/unauthorized");

  const [t, overview, canPay] = await Promise.all([
    getTranslations("billing"),
    getBillingOverview(session.clientId),
    hasPermission(session, "billing.manage"),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <CardTitle>{t("pageTitle")}</CardTitle>
        <p className="text-muted-foreground mt-2 text-sm">{t("pageSubtitle")}</p>
      </div>
      <BillingClient overview={overview} canPay={canPay} paymentsAvailable={getActivePaymentProvider() !== null} />
    </div>
  );
}
