import { manualProvider } from "./manual";
import { mockProvider } from "./mock";
import { stripeProvider } from "./stripe";
import type {
  CheckoutInput,
  CheckoutResult,
  PaymentProvider,
  RecurringAccount,
  RecurringBilling,
  RecurringCheckoutInput,
} from "./types";

export type {
  CheckoutInput,
  CheckoutResult,
  PaymentProvider,
  RecurringAccount,
  RecurringBilling,
  RecurringCheckoutInput,
};

const PROVIDERS: Record<string, PaymentProvider> = {
  [manualProvider.id]: manualProvider,
  [mockProvider.id]: mockProvider,
  [stripeProvider.id]: stripeProvider,
  // click: clickProvider,
  // payme: paymeProvider,
  // kaspi: kaspiProvider,
};

/**
 * The provider named in BILLING_PROVIDER, or null when it cannot take payments here:
 * "manual" (default: request + approval by the super admin), "stripe", or "mock" (test page).
 */
export function getActivePaymentProvider(): PaymentProvider | null {
  const id = process.env.BILLING_PROVIDER?.trim() || manualProvider.id;
  const provider = PROVIDERS[id];
  return provider && provider.isAvailable() ? provider : null;
}

export function getPaymentProvider(id: string): PaymentProvider | null {
  return PROVIDERS[id] ?? null;
}
