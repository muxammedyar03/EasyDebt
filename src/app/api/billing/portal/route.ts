import { NextRequest, NextResponse } from "next/server";

import { getSession } from "@/lib/auth";
import {
  appBaseUrl,
  canManageAccountBilling,
  loadAccountSubscription,
  toRecurringAccount,
} from "@/lib/billing/account-billing";
import { getPaymentProvider } from "@/lib/billing/providers";
import { hasPermission } from "@/lib/security/permission-access";

/** Link to the provider's own billing page (Stripe Customer Portal): card, invoices, cancellation. */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await hasPermission(session, "billing.manage")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });

    const { rootId, row, shopName } = await loadAccountSubscription(session.clientId);
    if (!(await canManageAccountBilling(session, rootId)))
      return NextResponse.json({ error: "mainShopOnly" }, { status: 403 });
    const provider = row?.provider ? getPaymentProvider(row.provider) : null;
    if (!row || !provider?.recurring?.managementUrl || !provider.isAvailable() || !row.provider_customer_id)
      return NextResponse.json({ error: "noRecurringSubscription" }, { status: 409 });

    const url = await provider.recurring.managementUrl(
      await toRecurringAccount(row, shopName, session.userId),
      `${appBaseUrl(req.nextUrl.origin)}/dashboard/billing`,
    );
    return NextResponse.json({ url });
  } catch (error) {
    console.error("Billing portal error:", error);
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
