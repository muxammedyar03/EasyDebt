/**
 * A payment provider takes a pending invoice and sends the shop owner somewhere to pay it.
 * Confirmation comes back separately (a provider's server callback, or the mock page), and the
 * server then calls applyPaidInvoice. No card data ever passes through EasyDebt.
 *
 * Providers that renew by themselves (Stripe) also implement `recurring`: the owner subscribes once,
 * the provider charges every period, and its webhooks keep the subscription row up to date.
 *
 * To add a provider (Click, Payme, Kaspi...): implement this interface, add its callback route that
 * verifies the provider's signature, and register it in ./index.ts.
 */
import type { BillingMonths, PlanId } from "../plans";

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

/** The account's subscription row, as recurring providers need it. */
export type RecurringAccount = {
  subscriptionId: number;
  /** Main shop of the account. */
  clientId: number;
  shopName: string;
  email: string | null;
  providerCustomerId: string | null;
  providerSubscriptionId: string | null;
  /** Current trial or prepaid period end; the provider starts charging after it, so no paid day is lost. */
  paidUntil: Date | null;
};

export type RecurringCheckoutInput = {
  account: RecurringAccount;
  plan: PlanId;
  months: BillingMonths;
  baseUrl: string;
  returnPath: string;
};

export interface RecurringBilling {
  /** Sends the owner to the provider's page to subscribe. */
  startCheckout(input: RecurringCheckoutInput): Promise<CheckoutResult>;
  /** Switches the running subscription to another plan or period. */
  changePlan(account: RecurringAccount, plan: PlanId, months: BillingMonths, isUpgrade: boolean): Promise<void>;
  /** Stops (true) or restarts (false) renewal at the end of the current period. */
  setCancelAtPeriodEnd(account: RecurringAccount, cancel: boolean): Promise<void>;
  /** The provider's own page for cards, invoices and cancellation, when it has one. */
  managementUrl?(account: RecurringAccount, returnUrl: string): Promise<string>;
}

export interface PaymentProvider {
  readonly id: string;
  /** Whether this provider may take payments in the current environment. */
  isAvailable(): boolean;
  /** One-off payment of an invoice (prepaid period). Recurring-only providers leave it out. */
  createCheckout?(input: CheckoutInput): Promise<CheckoutResult>;
  recurring?: RecurringBilling;
}
