import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createRequiredAuditLog } from "@/lib/audit";
import { getSession } from "@/lib/auth";
import { approveSubscriptionRequest, rejectSubscriptionRequest, RequestError } from "@/lib/billing/requests";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/security/permission-access";

const schema = z.object({
  action: z.enum(["approve", "reject"]),
  note: z.string().trim().max(500).optional(),
});

/** Super admin approves (after taking the payment) or rejects a subscription request. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session || session.role !== "SUPER_ADMIN" || !(await hasPermission(session, "plans.manage")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
    const { id } = await params;
    const input = schema.parse(await req.json());
    const note = input.note || null;
    if (input.action === "approve") await approveSubscriptionRequest(id, session.userId, note);
    else await rejectSubscriptionRequest(id, session.userId, note);

    const invoice = await prisma.billingInvoice.findUnique({ where: { external_id: id } });
    if (invoice) {
      await createRequiredAuditLog(prisma, {
        userId: session.userId,
        clientId: invoice.client_id,
        action: "UPDATE",
        entityType: "SUBSCRIPTION",
        entityId: invoice.subscription_id,
        newValue: { request: id, action: input.action, plan: invoice.plan, months: invoice.months, note },
        description:
          input.action === "approve"
            ? `Obuna arizasi tasdiqlandi: ${invoice.plan}, ${invoice.months} oy`
            : "Obuna arizasi rad etildi",
        ipAddress: req.headers.get("cf-connecting-ip") || "",
        userAgent: req.headers.get("user-agent") || "",
      });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "invalid" }, { status: 400 });
    if (error instanceof RequestError) return NextResponse.json({ error: error.code }, { status: error.status });
    console.error("Subscription request review error:", error);
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
