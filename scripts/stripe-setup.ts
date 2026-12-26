#!/usr/bin/env tsx
/**
 * Creates (or updates) EasyDebt's Stripe products and prices from the plan catalog.
 *
 *   npm run stripe:setup            # test keys only
 *   npm run stripe:setup -- --live  # live keys, only when you mean it
 *
 * Reads STRIPE_SECRET_KEY, STRIPE_CURRENCY and DATABASE_URL (for prices the super admin changed) from .env.
 */
import { getPlanCatalog } from "../src/lib/billing/plan-catalog";
import { PLANS } from "../src/lib/billing/plans";
import { getStripe, isStripeTestKey, stripeCurrency } from "../src/lib/billing/stripe/client";
import { syncStripePrices } from "../src/lib/billing/stripe/prices";
import { STRIPE_WEBHOOK_EVENTS } from "../src/lib/billing/stripe/sync";

async function main() {
  try {
    process.loadEnvFile(".env");
  } catch {
    // No .env file: use the environment as it is.
  }
  const stripe = getStripe();
  if (!stripe) throw new Error("STRIPE_SECRET_KEY is not set");
  if (!isStripeTestKey() && !process.argv.includes("--live")) {
    throw new Error("This is a live key. Run with --live only when you really want to create live prices.");
  }
  const catalog = process.env.DATABASE_URL ? await getPlanCatalog() : PLANS;
  const result = await syncStripePrices(stripe, catalog);
  console.log(
    `Stripe prices (${stripeCurrency()}): ${result.created.length} created, ${result.unchanged.length} unchanged`,
  );
  for (const key of result.created) console.log(`  + ${key}`);
  console.log("\nWebhook events to subscribe to:\n  " + STRIPE_WEBHOOK_EVENTS.join("\n  "));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
