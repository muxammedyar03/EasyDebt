import { mockProvider } from "./mock";
import type { CheckoutInput, CheckoutResult, PaymentProvider } from "./types";

export type { CheckoutInput, CheckoutResult, PaymentProvider };

const PROVIDERS: Record<string, PaymentProvider> = {
  [mockProvider.id]: mockProvider,
  // click: clickProvider,
  // payme: paymeProvider,
  // kaspi: kaspiProvider,
};

/** The provider named in BILLING_PROVIDER (default "mock"), or null when it cannot take payments here. */
export function getActivePaymentProvider(): PaymentProvider | null {
  const id = process.env.BILLING_PROVIDER?.trim() || mockProvider.id;
  const provider = PROVIDERS[id];
  return provider && provider.isAvailable() ? provider : null;
}

export function getPaymentProvider(id: string): PaymentProvider | null {
  return PROVIDERS[id] ?? null;
}
