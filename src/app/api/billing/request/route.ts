import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth";
import { canManageAccountBilling, loadAccountSubscription } from "@/lib/billing/account-billing";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/security/permission-access";

/** The owner withdraws their pending subscription request. */
export async function DELETE() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await hasPermission(session, "billing.manage")))
    return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
  const { rootId } = await loadAccountSubscription(session.clientId);
  if (!(await canManageAccountBilling(session, rootId)))
    return NextResponse.json({ error: "mainShopOnly" }, { status: 403 });
  const result = await prisma.billingInvoice.updateMany({
    where: { client_id: rootId, provider: "manual", status: "PENDING" },
    data: { status: "CANCELED", reviewed_at: new Date(), review_note: "Egasi bekor qildi" },
  });
  return NextResponse.json({ canceled: result.count });
}
