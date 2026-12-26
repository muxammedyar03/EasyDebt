/**
 * Keeps EasyDebt's subscription rows in step with Stripe. Every event is resolved through Stripe's own
 * objects to the Customer (one Stripe Customer per account), whose id is stored on our Subscription row.
 * Handlers are idempotent: they re-read the Stripe Subscription and write its current state, so events
 * delivered twice or out of order end in the same result.
 */
import type Stripe from "stripe";
import type { SubscriptionStatus } from "@prisma/client";

import { prisma } from "@/lib/prisma";

import type { BillingMonths, PlanId } from "../plans";

import { parseStripeLookupKey } from "./prices";

type IdOrObject = string | { id: string } | null | undefined;
const idOf = (value: IdOrObject): string | null =>
  value == null ? null : typeof value === "string" ? value : value.id;

/** Our status for a Stripe subscription status, or null when the row should not change. */
export function mapStripeStatus(status: Stripe.Subscription.Status): SubscriptionStatus | null {
  switch (status) {
    // past_due / unpaid: Stripe retries a failed renewal for a while; access then runs out with the
    // period (plus grace days).
    case "active":
    case "trialing":
    case "past_due":
    case "unpaid":
      return "ACTIVE";
    case "canceled":
      return "CANCELED";
    case "paused":
      return "EXPIRED";
    default:
      // incomplete / incomplete_expired: the first payment has not gone through, nothing to change.
      return null;
  }
}

export type StripeSubscriptionSnapshot = {
  status: SubscriptionStatus | null;
  plan: PlanId | null;
  months: BillingMonths | null;
  periodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
};

/** What a Stripe Subscription means for our row (pure, for tests). */
export function snapshotStripeSubscription(sub: Stripe.Subscription): StripeSubscriptionSnapshot {
  const item = sub.items.data[0];
  const parsed = parseStripeLookupKey(item?.price?.lookup_key);
  const periodEndSeconds = Math.max(0, ...sub.items.data.map((i) => i.current_period_end ?? 0));
  const endedAt = sub.status === "canceled" ? (sub.ended_at ?? sub.canceled_at) : null;
  const end = endedAt ?? (periodEndSeconds || null);
  return {
    status: mapStripeStatus(sub.status),
    plan: parsed?.plan ?? null,
    months: parsed?.months ?? null,
    periodEnd: end ? new Date(end * 1000) : null,
    cancelAtPeriodEnd: sub.cancel_at_period_end || sub.cancel_at !== null,
  };
}

async function findRowByCustomer(customerId: string | null) {
  if (!customerId) return null;
  return prisma.subscription.findUnique({ where: { provider_customer_id: customerId } });
}

/** Writes a Stripe Subscription's current state to our row. Returns false when no row matches. */
export async function applyStripeSubscription(sub: Stripe.Subscription): Promise<boolean> {
  const row = await findRowByCustomer(idOf(sub.customer));
  if (!row) {
    console.warn(`Stripe subscription ${sub.id}: no EasyDebt account for its customer`);
    return false;
  }
  // Only the subscription the account is linked to may change the row; a new one can take over once
  // the old one has ended.
  if (row.provider_subscription_id && row.provider_subscription_id !== sub.id && row.status !== "CANCELED") return true;
  const snap = snapshotStripeSubscription(sub);
  if (!snap.status) return true;

  const before = { plan: row.plan, status: row.status, current_period_end: row.current_period_end?.toISOString() };
  const updated = await prisma.subscription.update({
    where: { id: row.id },
    data: {
      provider: "stripe",
      provider_subscription_id: sub.id,
      status: snap.status,
      ...(snap.plan ? { plan: snap.plan } : {}),
      ...(snap.months ? { billing_months: snap.months } : {}),
      ...(snap.periodEnd ? { current_period_end: snap.periodEnd } : {}),
      cancel_at_period_end: snap.cancelAtPeriodEnd,
    },
  });
  if (before.plan !== updated.plan || before.status !== updated.status) {
    await prisma.auditLog.create({
      data: {
        client_id: row.client_id,
        action: "UPDATE",
        entity_type: "SUBSCRIPTION",
        entity_id: row.id,
        old_value: before,
        new_value: {
          plan: updated.plan,
          status: updated.status,
          current_period_end: updated.current_period_end?.toISOString() ?? null,
          stripe_subscription: sub.id,
        },
        description: `Stripe obunasi yangilandi: ${updated.plan}, ${updated.status}`,
      },
    });
  }
  return true;
}

async function refreshSubscription(stripe: Stripe, subscriptionId: string | null) {
  if (!subscriptionId) return;
  await applyStripeSubscription(await stripe.subscriptions.retrieve(subscriptionId));
}

/** Records a Stripe invoice in our billing history (paid or failed). */
async function recordStripeInvoice(stripe: Stripe, invoice: Stripe.Invoice, paid: boolean) {
  if (!invoice.id) return;
  const row = await findRowByCustomer(idOf(invoice.customer));
  if (!row) return;
  const subscriptionId = idOf(invoice.parent?.subscription_details?.subscription);
  let plan = row.plan;
  let months = row.billing_months ?? 1;
  if (subscriptionId) {
    const sub = await stripe.subscriptions.retrieve(subscriptionId);
    const snap = snapshotStripeSubscription(sub);
    plan = snap.plan ?? plan;
    months = snap.months ?? months;
  }
  const amountMinor = paid ? invoice.amount_paid : invoice.amount_due;
  const existing = await prisma.billingInvoice.findUnique({
    where: { provider_provider_ref: { provider: "stripe", provider_ref: invoice.id } },
  });
  if (existing?.status === "PAID") return;
  const data = {
    status: paid ? ("PAID" as const) : ("FAILED" as const),
    paid_at: paid ? new Date((invoice.status_transitions?.paid_at ?? Math.floor(Date.now() / 1000)) * 1000) : null,
    amount: amountMinor / 100,
    currency: invoice.currency.toUpperCase(),
    plan,
    months,
  };
  if (existing) {
    await prisma.billingInvoice.update({ where: { id: existing.id }, data });
  } else {
    await prisma.billingInvoice.create({
      data: {
        ...data,
        client_id: row.client_id,
        subscription_id: row.id,
        provider: "stripe",
        provider_ref: invoice.id,
      },
    });
  }
}

/** Refunds, disputes and fraud warnings: logged on the account for the super admin, access unchanged. */
async function recordRiskEvent(stripe: Stripe, event: Stripe.Event, chargeRef: IdOrObject) {
  const chargeId = idOf(chargeRef);
  if (!chargeId) return;
  const charge = await stripe.charges.retrieve(chargeId);
  const row = await findRowByCustomer(idOf(charge.customer));
  if (!row) return;
  await prisma.auditLog.create({
    data: {
      client_id: row.client_id,
      action: "UPDATE",
      entity_type: "SUBSCRIPTION",
      entity_id: row.id,
      new_value: {
        stripe_event: event.type,
        charge: charge.id,
        amount: charge.amount / 100,
        amount_refunded: charge.amount_refunded / 100,
        currency: charge.currency.toUpperCase(),
      },
      description: `Stripe: ${event.type}`,
    },
  });
}

/** Handles one verified webhook event. Throws on failures so Stripe retries the delivery. */
export async function handleStripeEvent(stripe: Stripe, event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      if (session.mode !== "subscription") return;
      const customerId = idOf(session.customer);
      const subscriptionId = idOf(session.subscription);
      const row = await findRowByCustomer(customerId);
      if (!row || !subscriptionId) return;
      await prisma.subscription.update({
        where: { id: row.id },
        data: { provider: "stripe", provider_subscription_id: subscriptionId },
      });
      await refreshSubscription(stripe, subscriptionId);
      return;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      await refreshSubscription(stripe, event.data.object.id);
      return;
    case "customer.subscription.deleted":
      await applyStripeSubscription(event.data.object);
      return;
    case "invoice.paid":
      await recordStripeInvoice(stripe, event.data.object, true);
      await refreshSubscription(stripe, idOf(event.data.object.parent?.subscription_details?.subscription));
      return;
    case "invoice.payment_failed":
      await recordStripeInvoice(stripe, event.data.object, false);
      return;
    case "charge.refunded":
      await recordRiskEvent(stripe, event, event.data.object.id);
      return;
    case "charge.dispute.created":
      await recordRiskEvent(stripe, event, event.data.object.charge);
      return;
    case "radar.early_fraud_warning.created":
      await recordRiskEvent(stripe, event, event.data.object.charge);
      return;
    default:
      return;
  }
}

/** Events the webhook endpoint should be subscribed to in the Stripe Dashboard. */
export const STRIPE_WEBHOOK_EVENTS = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_failed",
  "charge.refunded",
  "charge.dispute.created",
  "radar.early_fraud_warning.created",
] as const;
