import { notifySubscriptionRequested } from "../requests";

import type { PaymentProvider } from "./types";

/**
 * Subscription by request: the owner sends a request for a plan, the platform owner agrees on payment
 * with them outside the app (cash, transfer...), then approves the request in "Obuna arizalari". Approval
 * activates the plan and sends the owner an invoice-style notice (in the app and on Telegram).
 */
export const manualProvider: PaymentProvider = {
  id: "manual",
  isAvailable() {
    return true;
  },
  async createCheckout(input) {
    await notifySubscriptionRequested(input.invoiceId);
    return { redirectUrl: `${input.returnPath}?request=sent` };
  },
};
