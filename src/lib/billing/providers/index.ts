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
  [mockProvider.id]: mockProvider,
  [stripeProvider.id]: stripeProvider,
  // click: clickProvider,
  // payme: paymeProvider,
  // kaspi: kaspiProvider,
};

/** The provider named in BILLING_PROVIDER ("mock" by default, or "stripe"), or null when it cannot take payments here. */
export function getActivePaymentProvider(): PaymentProvider | null {
  const id = process.env.BILLING_PROVIDER?.trim() || mockProvider.id;
  const provider = PROVIDERS[id];
  return provider && provider.isAvailable() ? provider : null;
}

export function getPaymentProvider(id: string): PaymentProvider | null {
  return PROVIDERS[id] ?? null;
}
