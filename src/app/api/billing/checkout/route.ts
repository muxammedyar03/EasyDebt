import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { settingsRepository } from "@/entities/settings/api/settings.repository";
import { getSession } from "@/lib/auth";
import { BILLING_PERIODS, PLAN_IDS, planPrice, type BillingMonths } from "@/lib/billing/plans";
import { getActivePaymentProvider } from "@/lib/billing/providers";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/security/permission-access";

const checkoutSchema = z.object({
  plan: z.enum(PLAN_IDS),
  months: z
    .number()
    .int()
    .refine((m) => BILLING_PERIODS.some((p) => p.months === m)),
});

function appBaseUrl(req: NextRequest): string {
  return process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || req.nextUrl.origin;
}

/** Starts paying for a plan: creates a pending invoice and returns where to send the owner to pay it. */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await hasPermission(session, "billing.manage")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });

    const input = checkoutSchema.parse(await req.json());
    const months = input.months as BillingMonths;

    const subscription = await prisma.subscription.findUnique({ where: { client_id: session.clientId } });
    if (!subscription) {
      // Shops from before subscriptions keep their individual terms; the super admin assigns a plan.
      return NextResponse.json({ error: "legacyShop" }, { status: 409 });
    }

    const provider = getActivePaymentProvider();
    if (!provider) return NextResponse.json({ error: "paymentsUnavailable" }, { status: 503 });

    const currency = await settingsRepository.getCurrency(session.clientId);
    const amount = planPrice(input.plan, months, currency);

    const invoice = await prisma.billingInvoice.create({
      data: {
        client_id: session.clientId,
        subscription_id: subscription.id,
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
        baseUrl: appBaseUrl(req),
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
