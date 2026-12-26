import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getSession } from "@/lib/auth";
import { fitsPlanLimit, isClientWritable } from "@/lib/billing/subscription";
import { hasPermission } from "@/lib/security/permission-access";
import { CURRENCY_CODES } from "@/lib/shop-locale";
import { createAccountShop, listAccountShops, managedAccountFor } from "@/lib/shops/account-shops";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  currency: z.enum(CURRENCY_CODES as [string, ...string[]]).nullish(),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await hasPermission(session, "shops.view")))
    return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
  const rootId = await managedAccountFor(session);
  if (rootId === null) return NextResponse.json({ error: "notOwner" }, { status: 403 });
  return NextResponse.json({ shops: await listAccountShops(rootId) });
}

/** Adds an extra shop (branch) to the account, within the plan's shop limit. */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await hasPermission(session, "shops.manage")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
    const rootId = await managedAccountFor(session);
    if (rootId === null) return NextResponse.json({ error: "notOwner" }, { status: 403 });

    const input = createSchema.parse(await req.json());
    if (!(await isClientWritable(rootId))) return NextResponse.json({ error: "readOnly" }, { status: 402 });
    if (!(await fitsPlanLimit(rootId, "shops"))) return NextResponse.json({ error: "limitReached" }, { status: 402 });

    const shop = await createAccountShop(
      rootId,
      input.name,
      (input.currency as (typeof CURRENCY_CODES)[number] | null | undefined) ?? null,
      session.userId,
    );
    return NextResponse.json({ shop: { id: shop.id, name: shop.name } }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "invalid" }, { status: 400 });
    console.error("Create shop error:", error);
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
