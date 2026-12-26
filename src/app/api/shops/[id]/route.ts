import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createRequiredAuditLog } from "@/lib/audit";
import { getSession } from "@/lib/auth";
import { accountShopsWhere } from "@/lib/billing/account";
import { fitsPlanLimit } from "@/lib/billing/subscription";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/security/permission-access";
import { managedAccountFor } from "@/lib/shops/account-shops";

const patchSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    is_active: z.boolean().optional(),
  })
  .refine((v) => v.name !== undefined || v.is_active !== undefined);

/** Renames a shop of the account, or switches an extra shop off or back on. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await hasPermission(session, "shops.manage")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
    const rootId = await managedAccountFor(session);
    if (rootId === null) return NextResponse.json({ error: "notOwner" }, { status: 403 });

    const id = Number((await params).id);
    if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "invalid" }, { status: 400 });
    const input = patchSchema.parse(await req.json());

    const shop = await prisma.client.findFirst({
      where: { AND: [{ id }, accountShopsWhere(rootId)] },
      select: { id: true, name: true, is_active: true, parent_client_id: true },
    });
    if (!shop) return NextResponse.json({ error: "notFound" }, { status: 404 });

    if (input.is_active === false && shop.is_active) {
      if (shop.parent_client_id === null) return NextResponse.json({ error: "mainShop" }, { status: 409 });
      if (shop.id === session.clientId) return NextResponse.json({ error: "currentShop" }, { status: 409 });
    }
    if (input.is_active === true && !shop.is_active && !(await fitsPlanLimit(rootId, "shops")))
      return NextResponse.json({ error: "limitReached" }, { status: 402 });

    const updated = await prisma.client.update({
      where: { id: shop.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.is_active !== undefined ? { is_active: input.is_active } : {}),
      },
      select: { id: true, name: true, is_active: true },
    });
    await createRequiredAuditLog(prisma, {
      userId: session.userId,
      clientId: rootId,
      action: "UPDATE",
      entityType: "CLIENT",
      entityId: shop.id,
      oldValue: { name: shop.name, is_active: shop.is_active },
      newValue: { name: updated.name, is_active: updated.is_active },
      description: `Magazin o'zgartirildi: ${updated.name}`,
      ipAddress: req.headers.get("cf-connecting-ip") || "",
      userAgent: req.headers.get("user-agent") || "",
    });
    return NextResponse.json({ shop: updated });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "invalid" }, { status: 400 });
    console.error("Update shop error:", error);
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
