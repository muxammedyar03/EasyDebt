import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { settingsRepository } from "@/entities/settings/api/settings.repository";
import { getSession } from "@/lib/auth";
import { getAccountUsage } from "@/lib/billing/account";
import {
  appBaseUrl,
  canManageAccountBilling,
  hasLiveRecurringSubscription,
  loadAccountSubscription,
  toRecurringAccount,
} from "@/lib/billing/account-billing";
import { getPlanCatalog } from "@/lib/billing/plan-catalog";
import { BILLING_PERIODS, isPlanActive, PLAN_IDS, planPrice, type BillingMonths } from "@/lib/billing/plans";
import { getActivePaymentProvider } from "@/lib/billing/providers";
import { limitsExceeded } from "@/lib/billing/subscription-state";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/security/permission-access";

const checkoutSchema = z.object({
  plan: z.enum(PLAN_IDS),
  months: z
    .number()
    .int()
    .refine((m) => BILLING_PERIODS.some((p) => p.months === m)),
});

/**
 * Starts paying for a plan. A recurring provider (Stripe) gets a subscription checkout; a one-off
 * provider gets a pending invoice for a prepaid period. Either way the answer says where to send the
 * owner to pay.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await hasPermission(session, "billing.manage")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });

    const input = checkoutSchema.parse(await req.json());
    const months = input.months as BillingMonths;

    const { rootId, row, shopName } = await loadAccountSubscription(session.clientId);
    if (!(await canManageAccountBilling(session, rootId)))
      return NextResponse.json({ error: "mainShopOnly" }, { status: 403 });
    if (!row) {
      // Shops from before subscriptions keep their individual terms; the super admin assigns a plan.
      return NextResponse.json({ error: "legacyShop" }, { status: 409 });
    }

    const catalog = await getPlanCatalog();
    if (!isPlanActive(catalog[input.plan])) return NextResponse.json({ error: "planUnavailable" }, { status: 409 });
    const over = limitsExceeded(await getAccountUsage(rootId), catalog[input.plan].limits);
    if (over.length > 0) return NextResponse.json({ error: "overLimit", limits: over }, { status: 409 });

    const provider = getActivePaymentProvider();
    if (!provider) return NextResponse.json({ error: "paymentsUnavailable" }, { status: 503 });
    const baseUrl = appBaseUrl(req.nextUrl.origin);

    if (provider.recurring) {
      if (hasLiveRecurringSubscription(row)) return NextResponse.json({ error: "alreadySubscribed" }, { status: 409 });
      const account = await toRecurringAccount(row, shopName, session.userId);
      const checkout = await provider.recurring.startCheckout({
        account,
        plan: input.plan,
        months,
        baseUrl,
        returnPath: "/dashboard/billing",
      });
      return NextResponse.json({ redirectUrl: checkout.redirectUrl }, { status: 201 });
    }

    if (!provider.createCheckout) return NextResponse.json({ error: "paymentsUnavailable" }, { status: 503 });
    if (provider.id === "manual") {
      const pending = await prisma.billingInvoice.findFirst({
        where: { client_id: rootId, provider: "manual", status: "PENDING" },
        select: { id: true },
      });
      if (pending) return NextResponse.json({ error: "requestPending" }, { status: 409 });
    }
    const currency = await settingsRepository.getCurrency(rootId);
    const amount = planPrice(input.plan, months, currency, catalog);

    const invoice = await prisma.billingInvoice.create({
      data: {
        client_id: rootId,
        subscription_id: row.id,
        plan: input.plan,
        months,
        amount,
        currency,
        provider: provider.id,
        created_by: session.userId,
      },
    });

    try {
      const checkout = await provider.createCheckout({
        invoiceId: invoice.external_id,
        amount,
        currency,
        description: `EasyDebt ${input.plan}, ${months}`,
        baseUrl,
        returnPath: "/dashboard/billing",
      });
      if (checkout.providerRef) {
        await prisma.billingInvoice.update({ where: { id: invoice.id }, data: { provider_ref: checkout.providerRef } });
      }
      return NextResponse.json({ invoiceId: invoice.external_id, redirectUrl: checkout.redirectUrl }, { status: 201 });
    } catch (error) {
      await prisma.billingInvoice.update({ where: { id: invoice.id }, data: { status: "FAILED" } });
      throw error;
    }
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "invalid" }, { status: 400 });
    console.error("Billing checkout error:", error);
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
