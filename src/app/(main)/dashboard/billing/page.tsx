import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { getAccountRootId } from "@/lib/billing/account";
import { canManageAccountBilling } from "@/lib/billing/account-billing";
import { getBillingOverview } from "@/lib/billing/billing-overview";
import { getActivePaymentProvider } from "@/lib/billing/providers";
import { stripeCurrency } from "@/lib/billing/stripe/client";
import { hasPermission } from "@/lib/security/permission-access";
import { TelegramConnectCard } from "@/components/telegram/telegram-connect-card";

import { BillingClient } from "./_components/billing-client";

export default async function BillingPage() {
  const session = await getSession();
  if (!session || !(await hasPermission(session, "billing.view"))) redirect("/unauthorized");

  const rootId = await getAccountRootId(session.clientId);
  const [t, overview, mayPay, mainShopAdmin] = await Promise.all([
    getTranslations("billing"),
    getBillingOverview(session.clientId),
    hasPermission(session, "billing.manage"),
    canManageAccountBilling(session, rootId),
  ]);
  const provider = getActivePaymentProvider();

  return (
    <div className="space-y-6">
      <div>
        <CardTitle>{t("pageTitle")}</CardTitle>
        <p className="text-muted-foreground mt-2 text-sm">{t("pageSubtitle")}</p>
      </div>
      <BillingClient
        overview={overview}
        canPay={mayPay && mainShopAdmin}
        paymentsAvailable={provider !== null}
        providerId={provider?.id ?? null}
        chargeCurrency={
          provider?.id === "stripe" || overview.state.recurringProvider === "stripe" ? stripeCurrency() : null
        }
      />
      <TelegramConnectCard />
    </div>
  );
}
