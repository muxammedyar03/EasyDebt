import Stripe from "stripe";

import type { CurrencyCode } from "@/lib/shop-locale";

/**
 * Stripe settings come only from environment variables:
 *   STRIPE_SECRET_KEY      restricted or secret key (sk_test_/rk_test_ while testing)
 *   STRIPE_WEBHOOK_SECRET  signing secret of the webhook endpoint (/api/billing/stripe/webhook)
 *   STRIPE_CURRENCY        currency Stripe charges in: USD (default) or EUR; prices come from plans
 */
let client: Stripe | null = null;
let clientKey: string | null = null;

export function stripeSecretKey(): string | null {
  return process.env.STRIPE_SECRET_KEY?.trim() || null;
}

export function stripeWebhookSecret(): string | null {
  return process.env.STRIPE_WEBHOOK_SECRET?.trim() || null;
}

export function isStripeTestKey(key: string | null = stripeSecretKey()): boolean {
  return Boolean(key && /^(sk|rk)_test_/.test(key));
}

export function stripeCurrency(): Extract<CurrencyCode, "USD" | "EUR"> {
  return process.env.STRIPE_CURRENCY?.trim().toUpperCase() === "EUR" ? "EUR" : "USD";
}

/** One shared Stripe client (null when no key is set). */
export function getStripe(): Stripe | null {
  const key = stripeSecretKey();
  if (!key) return null;
  if (!client || clientKey !== key) {
    client = new Stripe(key, {
      maxNetworkRetries: 2,
      appInfo: { name: "EasyDebt" },
      // Lets tests point the SDK at a local stub server; unset in real deployments.
      ...(process.env.STRIPE_API_HOST
        ? {
            host: process.env.STRIPE_API_HOST,
            port: process.env.STRIPE_API_PORT,
            protocol: (process.env.STRIPE_API_PROTOCOL as "http" | "https" | undefined) ?? "https",
          }
        : {}),
    });
    clientKey = key;
  }
  return client;
}
