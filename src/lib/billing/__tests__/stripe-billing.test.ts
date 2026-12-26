import type Stripe from "stripe";

jest.mock("@/lib/prisma", () => ({ prisma: {} }));

import { PLANS } from "../plans";
import { parseStripeLookupKey, stripeLookupKey, stripeRecurring, stripeUnitAmount } from "../stripe/prices";
import { mapStripeStatus, snapshotStripeSubscription } from "../stripe/sync";

const subscription = (over: Partial<Stripe.Subscription> = {}, lookupKey = "easydebt_business_3m") =>
  ({
    id: "sub_1",
    status: "active",
    cancel_at_period_end: false,
    cancel_at: null,
    canceled_at: null,
    ended_at: null,
    items: { data: [{ current_period_end: 1_800_000_000, price: { lookup_key: lookupKey } }] },
    ...over,
  }) as unknown as Stripe.Subscription;

describe("Stripe price catalog", () => {
  it("round-trips lookup keys and rejects unknown ones", () => {
    expect(parseStripeLookupKey(stripeLookupKey("pro", 12))).toEqual({ plan: "pro", months: 12 });
    expect(parseStripeLookupKey("easydebt_gold_1m")).toBeNull();
    expect(parseStripeLookupKey("easydebt_start_2m")).toBeNull();
    expect(parseStripeLookupKey(null)).toBeNull();
  });

  it("bills 12 months yearly and charges the yearly discount", () => {
    expect(stripeRecurring(1)).toEqual({ interval: "month", interval_count: 1 });
    expect(stripeRecurring(3)).toEqual({ interval: "month", interval_count: 3 });
    expect(stripeRecurring(12)).toEqual({ interval: "year", interval_count: 1 });
    const monthlyCents = PLANS.start.monthlyPrice.USD * 100;
    expect(stripeUnitAmount(PLANS, "start", 12)).toBe(monthlyCents * 10);
  });
});

describe("Stripe subscription sync", () => {
  it("maps Stripe statuses to ours", () => {
    expect(mapStripeStatus("trialing")).toBe("ACTIVE");
    expect(mapStripeStatus("past_due")).toBe("ACTIVE");
    expect(mapStripeStatus("canceled")).toBe("CANCELED");
    expect(mapStripeStatus("paused")).toBe("EXPIRED");
    expect(mapStripeStatus("incomplete")).toBeNull();
  });

  it("reads plan, period and end date from the subscription item", () => {
    expect(snapshotStripeSubscription(subscription())).toEqual({
      status: "ACTIVE",
      plan: "business",
      months: 3,
      periodEnd: new Date(1_800_000_000 * 1000),
      cancelAtPeriodEnd: false,
    });
  });

  it("ends access when Stripe ended the subscription and flags a scheduled cancel", () => {
    expect(snapshotStripeSubscription(subscription({ status: "canceled", ended_at: 1_700_000_000 }))).toMatchObject({
      status: "CANCELED",
      periodEnd: new Date(1_700_000_000 * 1000),
    });
    expect(snapshotStripeSubscription(subscription({ cancel_at_period_end: true })).cancelAtPeriodEnd).toBe(true);
  });
});
