import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth";
import { getBillingOverview } from "@/lib/billing/billing-overview";
import { hasPermission } from "@/lib/security/permission-access";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await hasPermission(session, "billing.view")))
    return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
  return NextResponse.json(await getBillingOverview(session.clientId));
}
