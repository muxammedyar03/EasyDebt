import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createRequiredAuditLog } from "@/lib/audit";
import { getSession } from "@/lib/auth";
import { getAccountUsage } from "@/lib/billing/account";
import {
  canManageAccountBilling,
  hasLiveRecurringSubscription,
  loadAccountSubscription,
  toRecurringAccount,
} from "@/lib/billing/account-billing";
import { getPlanCatalog } from "@/lib/billing/plan-catalog";
import { BILLING_PERIODS, isPlanActive, isPlanId, PLAN_IDS, planRank, type BillingMonths } from "@/lib/billing/plans";
import { getPaymentProvider } from "@/lib/billing/providers";
import { limitsExceeded } from "@/lib/billing/subscription-state";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/security/permission-access";

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("change"),
    plan: z.enum(PLAN_IDS),
    months: z
      .number()
      .int()
      .refine((m) => BILLING_PERIODS.some((p) => p.months === m)),
  }),
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("resume") }),
]);

/** Owner changes the running (recurring) subscription: switch plan or period, cancel, or undo the cancel. */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await hasPermission(session, "billing.manage")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });

    const input = bodySchema.parse(await req.json());
    const { rootId, row, shopName } = await loadAccountSubscription(session.clientId);
    if (!(await canManageAccountBilling(session, rootId)))
      return NextResponse.json({ error: "mainShopOnly" }, { status: 403 });
    if (!row || !hasLiveRecurringSubscription(row))
      return NextResponse.json({ error: "noRecurringSubscription" }, { status: 409 });
    const provider = row.provider ? getPaymentProvider(row.provider) : null;
    if (!provider?.recurring || !provider.isAvailable())
      return NextResponse.json({ error: "paymentsUnavailable" }, { status: 503 });

    const account = await toRecurringAccount(row, shopName, session.userId);
    const before = { plan: row.plan, months: row.billing_months, cancel_at_period_end: row.cancel_at_period_end };

    if (input.action === "change") {
      const catalog = await getPlanCatalog();
      if (!isPlanActive(catalog[input.plan])) return NextResponse.json({ error: "planUnavailable" }, { status: 409 });
      const over = limitsExceeded(await getAccountUsage(rootId), catalog[input.plan].limits);
      if (over.length > 0) return NextResponse.json({ error: "overLimit", limits: over }, { status: 409 });
      const currentRank = isPlanId(row.plan) ? planRank(row.plan) : -1;
      const isUpgrade =
        planRank(input.plan) > currentRank ||
        (planRank(input.plan) === currentRank && input.months > (row.billing_months ?? 0));
      await provider.recurring.changePlan(account, input.plan, input.months as BillingMonths, isUpgrade);
    } else {
      await provider.recurring.setCancelAtPeriodEnd(account, input.action === "cancel");
    }

    await createRequiredAuditLog(prisma, {
      userId: session.userId,
      clientId: rootId,
      action: "UPDATE",
      entityType: "SUBSCRIPTION",
      entityId: row.id,
      oldValue: before,
      newValue: input,
      description:
        input.action === "change"
          ? `Tarif o'zgartirildi: ${input.plan}, ${input.months} oy`
          : input.action === "cancel"
            ? "Obuna davr oxirida to'xtatiladi"
            : "Obuna bekor qilish qaytarildi",
      ipAddress: req.headers.get("cf-connecting-ip") || "",
      userAgent: req.headers.get("user-agent") || "",
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "invalid" }, { status: 400 });
    console.error("Subscription change error:", error);
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
