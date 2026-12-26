import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { getPlanCatalog } from "@/lib/billing/plan-catalog";
import { isStripeTestKey, stripeCurrency, stripeSecretKey } from "@/lib/billing/stripe/client";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/security/permission-access";

import { PlansAdmin } from "./_components/plans-admin";

export default async function PlansPage() {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN" || !(await hasPermission(session, "plans.view")))
    redirect("/unauthorized");

  const [t, plans, counts, canManage] = await Promise.all([
    getTranslations("plansAdmin"),
    getPlanCatalog(),
    prisma.subscription.groupBy({ by: ["plan"], _count: { _all: true } }),
    hasPermission(session, "plans.manage"),
  ]);
  const key = stripeSecretKey();

  return (
    <div className="space-y-6">
      <div>
        <CardTitle>{t("pageTitle")}</CardTitle>
        <p className="text-muted-foreground mt-2 text-sm">{t("pageSubtitle")}</p>
      </div>
      <PlansAdmin
        plans={plans}
        subscribers={Object.fromEntries(counts.map((c) => [c.plan, c._count._all]))}
        canManage={canManage}
        stripe={key ? { currency: stripeCurrency(), live: !isStripeTestKey(key) } : null}
      />
    </div>
  );
}
