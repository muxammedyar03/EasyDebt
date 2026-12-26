/**
 * Stripe catalog for the plans: one Product per plan (id "easydebt_<plan>") and one recurring Price per
 * billing period, found by lookup key "easydebt_<plan>_<months>m". Prices are never typed into env vars:
 * syncStripePrices() creates or updates them from the plan catalog.
 */
import type Stripe from "stripe";

import {
  BILLING_PERIODS,
  isBillingMonths,
  isPlanId,
  PLAN_IDS,
  type BillingMonths,
  type PlanCatalog,
  type PlanId,
} from "../plans";

import { stripeCurrency } from "./client";

export function stripeProductId(plan: PlanId): string {
  return `easydebt_${plan}`;
}

export function stripeLookupKey(plan: PlanId, months: BillingMonths): string {
  return `easydebt_${plan}_${months}m`;
}

export function parseStripeLookupKey(key: string | null | undefined): { plan: PlanId; months: BillingMonths } | null {
  const match = key?.match(/^easydebt_([a-z]+)_(\d+)m$/);
  if (!match) return null;
  const months = Number(match[2]);
  return isPlanId(match[1]) && isBillingMonths(months) ? { plan: match[1], months } : null;
}

export function stripeRecurring(months: BillingMonths): { interval: "month" | "year"; interval_count: number } {
  return months === 12 ? { interval: "year", interval_count: 1 } : { interval: "month", interval_count: months };
}

/** Amount in minor units (cents) for a period of a plan, in the Stripe currency. */
export function stripeUnitAmount(catalog: PlanCatalog, plan: PlanId, months: BillingMonths): number {
  const period = BILLING_PERIODS.find((p) => p.months === months)!;
  return Math.round(catalog[plan].monthlyPrice[stripeCurrency()] * period.chargedMonths * 100);
}

const PRICE_CACHE_MS = 5 * 60_000;
const priceCache = new Map<string, { at: number; id: string }>();

/** Active Stripe Price id for a plan and period, or null when syncStripePrices() has not been run. */
export async function resolveStripePriceId(
  stripe: Stripe,
  plan: PlanId,
  months: BillingMonths,
): Promise<string | null> {
  const key = stripeLookupKey(plan, months);
  const hit = priceCache.get(key);
  if (hit && Date.now() - hit.at < PRICE_CACHE_MS) return hit.id;
  const prices = await stripe.prices.list({ lookup_keys: [key], active: true, limit: 1 });
  const id = prices.data[0]?.id ?? null;
  if (id) priceCache.set(key, { at: Date.now(), id });
  return id;
}

export type StripeSyncResult = { created: string[]; unchanged: string[] };

/**
 * Makes Stripe's products and prices match the catalog. A changed amount gets a new Price that takes
 * over the lookup key; the old one is archived. Existing subscribers keep the price they signed up with
 * until they change plan (Stripe's own rule).
 */
export async function syncStripePrices(stripe: Stripe, catalog: PlanCatalog): Promise<StripeSyncResult> {
  const currency = stripeCurrency().toLowerCase();
  const result: StripeSyncResult = { created: [], unchanged: [] };
  for (const plan of PLAN_IDS) {
    const productId = stripeProductId(plan);
    const name = `EasyDebt ${plan.charAt(0).toUpperCase()}${plan.slice(1)}`;
    try {
      await stripe.products.retrieve(productId);
      await stripe.products.update(productId, { name, active: true });
    } catch (error) {
      if ((error as { code?: string }).code !== "resource_missing") throw error;
      await stripe.products.create({ id: productId, name, metadata: { easydebt_plan: plan } });
    }
    for (const { months } of BILLING_PERIODS) {
      const lookupKey = stripeLookupKey(plan, months);
      const amount = stripeUnitAmount(catalog, plan, months);
      const recurring = stripeRecurring(months);
      const existing = (await stripe.prices.list({ lookup_keys: [lookupKey], limit: 1 })).data[0];
      const same =
        existing &&
        existing.active &&
        existing.product === productId &&
        existing.currency === currency &&
        existing.unit_amount === amount &&
        existing.recurring?.interval === recurring.interval &&
        existing.recurring?.interval_count === recurring.interval_count;
      if (same) {
        result.unchanged.push(lookupKey);
        continue;
      }
      await stripe.prices.create({
        product: productId,
        currency,
        unit_amount: amount,
        recurring,
        lookup_key: lookupKey,
        transfer_lookup_key: true,
        metadata: { easydebt_plan: plan, easydebt_months: String(months) },
      });
      if (existing?.active) await stripe.prices.update(existing.id, { active: false });
      priceCache.delete(lookupKey);
      result.created.push(lookupKey);
    }
  }
  return result;
}
