import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth";
import { getPlanCatalog, invalidatePlanCatalog } from "@/lib/billing/plan-catalog";
import { getStripe } from "@/lib/billing/stripe/client";
import { syncStripePrices } from "@/lib/billing/stripe/prices";
import { hasPermission } from "@/lib/security/permission-access";

/** Super admin pushes the plan prices to Stripe (products and recurring prices by lookup key). */
export async function POST() {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN" || !(await hasPermission(session, "plans.manage")))
    return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
  const stripe = getStripe();
  if (!stripe) return NextResponse.json({ error: "stripeOff" }, { status: 409 });
  try {
    invalidatePlanCatalog();
    const result = await syncStripePrices(stripe, await getPlanCatalog());
    return NextResponse.json(result);
  } catch (error) {
    console.error("Stripe price sync error:", error);
    return NextResponse.json(
      { error: "stripe", message: error instanceof Error ? error.message : "unknown" },
      { status: 502 },
    );
  }
}
