import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { getSession } from "@/lib/auth";
import { getPaymentProvider } from "@/lib/billing/providers";
import { getAccountRootId } from "@/lib/billing/account";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/security/permission-access";
import { formatMoney, parseCurrency } from "@/lib/shop-locale";

import { MockCheckoutActions } from "./mock-checkout-actions";

/** Stand-in for a payment provider's page while no real provider is connected. */
export default async function MockCheckoutPage({ params }: { params: Promise<{ invoiceId: string }> }) {
  if (!getPaymentProvider("mock")?.isAvailable()) notFound();
  const session = await getSession();
  if (!session) redirect("/auth/login");
  if (!(await hasPermission(session, "billing.manage"))) redirect("/unauthorized");

  const { invoiceId } = await params;
  const invoice = await prisma.billingInvoice.findFirst({
    where: { external_id: invoiceId, client_id: await getAccountRootId(session.clientId), provider: "mock" },
  });
  if (!invoice) notFound();

  const t = await getTranslations("billing");
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5 rounded-2xl border p-6 shadow-sm">
        <div className="space-y-2">
          <h1 className="text-xl font-semibold">{t("mock.title")}</h1>
          <p className="text-muted-foreground text-sm">{t("mock.text")}</p>
        </div>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{t("mock.invoice")}</dt>
            <dd className="font-mono text-xs">{invoice.external_id.slice(0, 8)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{t("plan")}</dt>
            <dd>
              {t(`plans.${invoice.plan as "start" | "business" | "pro"}`)}, {t("months", { count: invoice.months })}
            </dd>
          </div>
          <div className="flex justify-between gap-4 text-base font-semibold">
            <dt>{t("amount")}</dt>
            <dd>{formatMoney(Number(invoice.amount), parseCurrency(invoice.currency))}</dd>
          </div>
        </dl>
        <MockCheckoutActions invoiceId={invoice.external_id} initialStatus={invoice.status} />
      </div>
    </main>
  );
}
