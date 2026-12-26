import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createRequiredAuditLog } from "@/lib/audit";
import { getSession } from "@/lib/auth";
import { PLAN_IDS } from "@/lib/billing/plans";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/security/permission-access";

const schema = z.object({
  plan: z.enum(PLAN_IDS),
  status: z.enum(["TRIAL", "ACTIVE", "EXPIRED", "CANCELED"]),
  /** When the trial (for TRIAL) or the paid period (otherwise) ends. */
  ends_at: z.coerce.date(),
});

/** Super admin sets a shop's plan, status and end date by hand (e.g. after a cash or bank payment). */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session || session.role !== "SUPER_ADMIN" || !(await hasPermission(session, "clients.manage")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });

    const { id: idParam } = await params;
    const clientId = Number(idParam);
    if (!Number.isInteger(clientId) || clientId <= 0)
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });

    const input = schema.parse(await req.json());
    const dates =
      input.status === "TRIAL"
        ? { trial_ends_at: input.ends_at, current_period_end: null }
        : { current_period_end: input.ends_at };

    const result = await prisma.$transaction(async (tx) => {
      const client = await tx.client.findUnique({
        where: { id: clientId },
        select: { id: true, name: true, parent_client_id: true },
      });
      if (!client) return null;
      // A branch has no subscription of its own: it uses its main shop's.
      if (client.parent_client_id !== null) return "branch" as const;
      const before = await tx.subscription.findUnique({ where: { client_id: clientId } });
      const saved = await tx.subscription.upsert({
        where: { client_id: clientId },
        update: { plan: input.plan, status: input.status, ...dates },
        create: { client_id: clientId, plan: input.plan, status: input.status, ...dates },
      });
      await createRequiredAuditLog(tx, {
        userId: session.userId,
        clientId,
        action: before ? "UPDATE" : "CREATE",
        entityType: "SUBSCRIPTION",
        entityId: saved.id,
        oldValue: before
          ? {
              plan: before.plan,
              status: before.status,
              trial_ends_at: before.trial_ends_at?.toISOString() ?? null,
              current_period_end: before.current_period_end?.toISOString() ?? null,
            }
          : undefined,
        newValue: { plan: saved.plan, status: saved.status, ends_at: input.ends_at.toISOString() },
        description: `Obuna qo'lda o'zgartirildi: ${client.name}`,
        ipAddress: req.headers.get("cf-connecting-ip") || "",
        userAgent: req.headers.get("user-agent") || "",
      });
      return saved;
    });
    if (!result) return NextResponse.json({ error: "Topilmadi" }, { status: 404 });
    if (result === "branch")
      return NextResponse.json({ error: "Filial obunasi asosiy magazin orqali boshqariladi" }, { status: 409 });
    return NextResponse.json({ subscription: result });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Validation error" }, { status: 400 });
    console.error("Update subscription error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
