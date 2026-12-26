import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getSession } from "@/lib/auth";
import { applyPaidInvoice } from "@/lib/billing/subscription";
import { getPaymentProvider } from "@/lib/billing/providers";
import { getAccountRootId } from "@/lib/billing/account";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/security/permission-access";

const bodySchema = z.object({ outcome: z.enum(["paid", "canceled"]) });

/** Test payment: the owner presses Pay or Cancel on the mock checkout page. No money moves. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ invoiceId: string }> }) {
  try {
    const mock = getPaymentProvider("mock");
    if (!mock?.isAvailable()) return NextResponse.json({ error: "paymentsUnavailable" }, { status: 404 });

    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await hasPermission(session, "billing.manage")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });

    const { invoiceId } = await params;
    const { outcome } = bodySchema.parse(await req.json());
    const invoice = await prisma.billingInvoice.findFirst({
      where: { external_id: invoiceId, client_id: await getAccountRootId(session.clientId), provider: "mock" },
    });
    if (!invoice) return NextResponse.json({ error: "notFound" }, { status: 404 });
    if (invoice.status !== "PENDING" && !(outcome === "paid" && invoice.status === "PAID"))
      return NextResponse.json({ error: "notPending" }, { status: 409 });

    if (outcome === "canceled") {
      await prisma.billingInvoice.updateMany({
        where: { id: invoice.id, status: "PENDING" },
        data: { status: "CANCELED" },
      });
      return NextResponse.json({ status: "CANCELED" });
    }
    await applyPaidInvoice(invoice.id, `mock-${invoice.external_id}`);
    return NextResponse.json({ status: "PAID" });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "invalid" }, { status: 400 });
    console.error("Mock payment error:", error);
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
