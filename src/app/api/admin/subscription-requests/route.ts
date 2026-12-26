import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth";
import { listSubscriptionRequests } from "@/lib/billing/request-list";
import { hasPermission } from "@/lib/security/permission-access";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN" || !(await hasPermission(session, "plans.view")))
    return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
  return NextResponse.json({ requests: await listSubscriptionRequests() });
}
