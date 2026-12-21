import type { CheckoutInput, CheckoutResult, PaymentProvider } from "./types";

/**
 * Test provider: shows an in-app page where the owner presses "Pay" or "Cancel". No money moves.
 * Off in production unless BILLING_ALLOW_MOCK=true, so it can never hand out free subscriptions
 * on the live site by accident.
 */
export const mockProvider: PaymentProvider = {
  id: "mock",
  isAvailable() {
    return process.env.NODE_ENV !== "production" || process.env.BILLING_ALLOW_MOCK === "true";
  },
  async createCheckout(input: CheckoutInput): Promise<CheckoutResult> {
    return { redirectUrl: `/billing/mock-checkout/${encodeURIComponent(input.invoiceId)}` };
  },
};
