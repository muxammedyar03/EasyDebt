import { prisma } from "@/lib/prisma";

import { getStripe, stripeSecretKey, stripeWebhookSecret } from "../stripe/client";
import { resolveStripePriceId } from "../stripe/prices";
import { applyStripeSubscription } from "../stripe/sync";

import type { PaymentProvider, RecurringAccount } from "./types";

/** Label for this checkout flow in the Stripe Dashboard (fixed random suffix, as Stripe recommends). */
const INTEGRATION_IDENTIFIER = "easydebt_subscribe_qhzmtwkd";
/** Stripe needs a trial end at least 48 hours ahead. */
const MIN_TRIAL_MS = 48 * 60 * 60 * 1000;

function requireStripe() {
  const stripe = getStripe();
  if (!stripe) throw new Error("Stripe is not configured");
  return stripe;
}

async function priceIdOrThrow(
  plan: Parameters<typeof resolveStripePriceId>[1],
  months: Parameters<typeof resolveStripePriceId>[2],
) {
  const priceId = await resolveStripePriceId(requireStripe(), plan, months);
  if (!priceId) throw new Error(`No Stripe price for ${plan}/${months}m: run the Stripe price sync first`);
  return priceId;
}

/** The account's Stripe Customer, created on first use and stored on the subscription row. */
async function ensureCustomer(account: RecurringAccount): Promise<string> {
  if (account.providerCustomerId) return account.providerCustomerId;
  const stripe = requireStripe();
  const customer = await stripe.customers.create(
    {
      name: account.shopName,
      ...(account.email ? { email: account.email } : {}),
      metadata: { easydebt_client_id: String(account.clientId) },
    },
    { idempotencyKey: `easydebt-customer-${account.subscriptionId}` },
  );
  const saved = await prisma.subscription.updateMany({
    where: { id: account.subscriptionId, provider_customer_id: null },
    data: { provider_customer_id: customer.id },
  });
  if (saved.count === 0) {
    const row = await prisma.subscription.findUnique({ where: { id: account.subscriptionId } });
    if (row?.provider_customer_id) return row.provider_customer_id;
  }
  return customer.id;
}

async function runningSubscription(account: RecurringAccount) {
  if (!account.providerSubscriptionId) throw new Error("No Stripe subscription");
  const stripe = requireStripe();
  const sub = await stripe.subscriptions.retrieve(account.providerSubscriptionId);
  const item = sub.items.data[0];
  if (!item) throw new Error("Stripe subscription has no items");
  return { stripe, sub, item };
}

/**
 * Stripe Billing: the owner subscribes in Stripe Checkout, Stripe charges every period, and webhooks
 * (/api/billing/stripe/webhook) keep the row current. Needs STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET.
 */
export const stripeProvider: PaymentProvider = {
  id: "stripe",
  isAvailable() {
    return Boolean(stripeSecretKey() && stripeWebhookSecret());
  },
  recurring: {
    async startCheckout({ account, plan, months, baseUrl, returnPath }) {
      const stripe = requireStripe();
      const [customer, price] = await Promise.all([ensureCustomer(account), priceIdOrThrow(plan, months)]);
      const trialEnd =
        account.paidUntil && account.paidUntil.getTime() - Date.now() > MIN_TRIAL_MS
          ? Math.floor(account.paidUntil.getTime() / 1000)
          : undefined;
      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        customer,
        client_reference_id: String(account.subscriptionId),
        line_items: [{ price, quantity: 1 }],
        subscription_data: trialEnd ? { trial_end: trialEnd } : undefined,
        success_url: `${baseUrl}${returnPath}?checkout=success`,
        cancel_url: `${baseUrl}${returnPath}?checkout=canceled`,
        integration_identifier: INTEGRATION_IDENTIFIER,
      });
      if (!session.url) throw new Error("Stripe Checkout returned no URL");
      return { redirectUrl: session.url, providerRef: session.id };
    },

    async changePlan(account, plan, months, isUpgrade) {
      const { stripe, sub, item } = await runningSubscription(account);
      const price = await priceIdOrThrow(plan, months);
      if (item.price.id === price) return;
      const updated = await stripe.subscriptions.update(sub.id, {
        items: [{ id: item.id, price }],
        // An upgrade is charged now (and only applied if that payment succeeds); a downgrade leaves a
        // credit for the unused part that Stripe takes off the next invoice.
        proration_behavior: isUpgrade ? "always_invoice" : "create_prorations",
        ...(isUpgrade ? { payment_behavior: "pending_if_incomplete" as const } : {}),
      });
      await applyStripeSubscription(updated);
    },

    async setCancelAtPeriodEnd(account, cancel) {
      const { stripe, sub } = await runningSubscription(account);
      const updated = await stripe.subscriptions.update(sub.id, { cancel_at_period_end: cancel });
      await applyStripeSubscription(updated);
    },

    async managementUrl(account, returnUrl) {
      const stripe = requireStripe();
      const customer = await ensureCustomer(account);
      const session = await stripe.billingPortal.sessions.create({ customer, return_url: returnUrl });
      return session.url;
    },
  },
};
