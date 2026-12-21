/**
 * A payment provider takes a pending invoice and sends the shop owner somewhere to pay it.
 * Confirmation comes back separately (a provider's server callback, or the mock page), and the
 * server then calls applyPaidInvoice. No card data ever passes through EasyDebt.
 *
 * To add a real provider (Click, Payme, Kaspi...): implement this interface, add its callback
 * route that verifies the provider's signature, and register it in ./index.ts.
 */
export type CheckoutInput = {
  /** Public invoice id (BillingInvoice.external_id). */
  invoiceId: string;
  amount: number;
  currency: string;
  description: string;
  /** Absolute URL of the app, e.g. https://easydebt.uz */
  baseUrl: string;
  /** Where the owner comes back to after paying or canceling. */
  returnPath: string;
};

export type CheckoutResult = {
  /** URL to send the owner to (absolute, or a path inside the app). */
  redirectUrl: string;
  /** Id the provider uses for this payment, if it gives one up front. */
  providerRef?: string;
};

export interface PaymentProvider {
  readonly id: string;
  /** Whether this provider may take payments in the current environment. */
  isAvailable(): boolean;
  createCheckout(input: CheckoutInput): Promise<CheckoutResult>;
}
