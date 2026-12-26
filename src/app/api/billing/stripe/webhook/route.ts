import { NextRequest, NextResponse } from "next/server";

import { getStripe, stripeWebhookSecret } from "@/lib/billing/stripe/client";
import { handleStripeEvent } from "@/lib/billing/stripe/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe webhook endpoint. Public (Stripe calls it), so nothing is trusted until the signature checks
 * out against STRIPE_WEBHOOK_SECRET. A 500 makes Stripe deliver the event again later.
 */
export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const secret = stripeWebhookSecret();
  if (!stripe || !secret) return NextResponse.json({ error: "Stripe is not configured" }, { status: 404 });

  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  const payload = await req.text();
  let event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    await handleStripeEvent(stripe, event);
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error(`Stripe webhook ${event.type} (${event.id}) failed:`, error);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }
}
