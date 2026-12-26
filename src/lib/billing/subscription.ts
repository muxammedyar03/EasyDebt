import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import type { PermissionKey } from "@/lib/security/permission-catalog";

import { countActiveAccountShops, getAccountRootId } from "./account";
import { getPlanCatalog } from "./plan-catalog";
import { TRIAL_DAYS, TRIAL_PLAN } from "./plans";
import { extendPeriod, subscriptionState, withinLimit, type SubscriptionState } from "./subscription-state";

type Db = Prisma.TransactionClient | typeof prisma;

/**
 * Actions that change a shop's data. Once a subscription runs out these are refused for everyone
 * but the super admin, so the shop becomes read-only: its data stays visible and exportable.
 */
export const WRITE_PERMISSION_KEYS: ReadonlySet<PermissionKey> = new Set<PermissionKey>([
  "debtors.create",
  "debtors.edit",
  "debtors.delete",
  "debtors.import",
  "debts.create",
  "debts.edit",
  "debts.delete",
  "payments.create",
  "payments.edit",
  "payments.delete",
  "reminders.manage",
  "companies.create",
  "companies.edit",
  "companies.delete",
  "company-debts.create",
  "company-debts.edit",
  "company-payments.create",
  "company-payments.edit",
  "users.create",
  "audit.undo",
  "audit.cancel",
]);

export const SUBSCRIPTION_SELECT = {
  plan: true,
  status: true,
  trial_ends_at: true,
  current_period_end: true,
  cancel_at_period_end: true,
  provider: true,
} as const;

/** Subscription state of the shop's account (a branch shares its main shop's subscription). */
export async function getSubscriptionState(clientId: number, db: Db = prisma): Promise<SubscriptionState> {
  const rootId = await getAccountRootId(clientId, db);
  const [row, catalog] = await Promise.all([
    db.subscription.findUnique({ where: { client_id: rootId }, select: SUBSCRIPTION_SELECT }),
    getPlanCatalog(),
  ]);
  return subscriptionState(row, new Date(), catalog);
}

export async function isClientWritable(clientId: number, db: Db = prisma): Promise<boolean> {
  return (await getSubscriptionState(clientId, db)).canWrite;
}

/** Trial for a shop that signed up by itself. */
export async function createTrialSubscription(tx: Prisma.TransactionClient, clientId: number, now = new Date()) {
  const trialEndsAt = new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
  return tx.subscription.create({
    data: { client_id: clientId, plan: TRIAL_PLAN, status: "TRIAL", trial_ends_at: trialEndsAt },
  });
}

export type LimitKind = "debtors" | "users" | "shops";

/**
 * Whether `adding` more debtors or staff accounts fit in the shop (limits are per shop), or more
 * shops fit in its account.
 */
export async function fitsPlanLimit(clientId: number, kind: LimitKind, adding = 1, db: Db = prisma): Promise<boolean> {
  const state = await getSubscriptionState(clientId, db);
  const limit =
    kind === "debtors" ? state.limits.maxDebtors : kind === "users" ? state.limits.maxUsers : state.limits.maxShops;
  if (limit === null) return true;
  let count: number;
  if (kind === "debtors") count = await db.debtor.count({ where: { client_id: clientId } });
  else if (kind === "users")
    count = await db.user.count({ where: { client_id: clientId, role: { not: "SUPER_ADMIN" } } });
  else count = await countActiveAccountShops(await getAccountRootId(clientId, db), db);
  return withinLimit(limit, count, adding);
}

/**
 * Marks an invoice paid and extends the shop's subscription. Safe to call more than once for the
 * same invoice (a provider may report the same payment twice): only the first call extends.
 */
export async function applyPaidInvoice(invoiceId: number, providerRef?: string | null, now = new Date()) {
  return prisma.$transaction(async (tx) => {
    // Serialize concurrent confirmations of one invoice.
    await tx.$queryRaw`SELECT id FROM billing_invoices WHERE id = ${invoiceId} FOR UPDATE`;
    const invoice = await tx.billingInvoice.findUnique({ where: { id: invoiceId }, include: { subscription: true } });
    if (!invoice) throw new Error("Invoice not found");
    if (invoice.status === "PAID") return { invoice, alreadyPaid: true as const };
    if (invoice.status !== "PENDING") throw new Error(`Invoice is ${invoice.status}`);

    const sub = invoice.subscription;
    const currentEnd = sub.status === "TRIAL" ? sub.trial_ends_at : sub.current_period_end;
    const periodEnd = extendPeriod(sub.status === "EXPIRED" ? null : currentEnd, invoice.months, now);

    const paid = await tx.billingInvoice.update({
      where: { id: invoice.id },
      data: { status: "PAID", paid_at: now, ...(providerRef ? { provider_ref: providerRef } : {}) },
    });
    await tx.subscription.update({
      where: { id: sub.id },
      data: { plan: invoice.plan, status: "ACTIVE", current_period_end: periodEnd },
    });
    await tx.auditLog.create({
      data: {
        client_id: invoice.client_id,
        user_id: invoice.created_by,
        action: "UPDATE",
        entity_type: "SUBSCRIPTION",
        entity_id: sub.id,
        new_value: {
          invoice: invoice.external_id,
          plan: invoice.plan,
          months: invoice.months,
          amount: invoice.amount.toString(),
          currency: invoice.currency,
          provider: invoice.provider,
          current_period_end: periodEnd.toISOString(),
        },
        description: `Obuna to'landi: ${invoice.plan}, ${invoice.months} oy`,
      },
    });
    return { invoice: paid, alreadyPaid: false as const };
  });
}
