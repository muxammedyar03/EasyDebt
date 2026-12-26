import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createRequiredAuditLog } from "@/lib/audit";
import { getSession } from "@/lib/auth";
import { getPlanCatalog, savePlan } from "@/lib/billing/plan-catalog";
import { PLAN_IDS } from "@/lib/billing/plans";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/security/permission-access";
import { CURRENCY_CODES, type CurrencyCode } from "@/lib/shop-locale";

export const dynamic = "force-dynamic";

const limit = z.number().int().positive().max(1_000_000).nullable();
const schema = z.object({
  id: z.enum(PLAN_IDS),
  monthlyPrice: z.object(
    Object.fromEntries(CURRENCY_CODES.map((c) => [c, z.number().nonnegative().max(1_000_000_000)])) as Record<
      CurrencyCode,
      z.ZodNumber
    >,
  ),
  maxUsers: limit,
  maxDebtors: limit,
  maxShops: limit,
  active: z.boolean(),
  highlighted: z.boolean(),
});

export async function GET() {
  const session = await getSession();
  if (!session || !(await hasPermission(session, "plans.view")))
    return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
  return NextResponse.json({ plans: await getPlanCatalog() });
}

/** Super admin edits a plan's prices, limits and availability. */
export async function PUT(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.role !== "SUPER_ADMIN" || !(await hasPermission(session, "plans.manage")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
    const input = schema.parse(await req.json());
    const before = (await getPlanCatalog())[input.id];
    await savePlan(input.id, input, session.userId);
    await createRequiredAuditLog(prisma, {
      userId: session.userId,
      clientId: session.clientId,
      action: "UPDATE",
      entityType: "SUBSCRIPTION",
      oldValue: before,
      newValue: input,
      description: `Tarif o'zgartirildi: ${input.id}`,
      ipAddress: req.headers.get("cf-connecting-ip") || "",
      userAgent: req.headers.get("user-agent") || "",
    });
    return NextResponse.json({ plans: await getPlanCatalog() });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "invalid" }, { status: 400 });
    console.error("Save plan error:", error);
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
