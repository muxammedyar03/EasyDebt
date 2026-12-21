import { settingsRepository } from "@/entities/settings/api/settings.repository";
import { prisma } from "@/lib/prisma";
import type { CurrencyCode } from "@/lib/shop-locale";

import { subscriptionState, type SubscriptionState } from "./subscription-state";

export type BillingInvoiceView = {
  id: string;
  plan: string;
  months: number;
  amount: number;
  currency: string;
  provider: string;
  status: "PENDING" | "PAID" | "FAILED" | "CANCELED";
  created_at: string;
  paid_at: string | null;
};

export type BillingOverview = {
  state: Omit<SubscriptionState, "endsAt"> & { endsAt: string | null };
  currency: CurrencyCode;
  usage: { users: number; debtors: number };
  invoices: BillingInvoiceView[];
};

/** Everything the billing page shows for one shop. */
export async function getBillingOverview(clientId: number): Promise<BillingOverview> {
  const [row, currency, users, debtors, invoices] = await Promise.all([
    prisma.subscription.findUnique({
      where: { client_id: clientId },
      select: { plan: true, status: true, trial_ends_at: true, current_period_end: true },
    }),
    settingsRepository.getCurrency(clientId),
    prisma.user.count({ where: { client_id: clientId, role: { not: "SUPER_ADMIN" } } }),
    prisma.debtor.count({ where: { client_id: clientId } }),
    prisma.billingInvoice.findMany({
      where: { client_id: clientId },
      orderBy: { created_at: "desc" },
      take: 20,
    }),
  ]);
  const state = subscriptionState(row);
  return {
    state: { ...state, endsAt: state.endsAt?.toISOString() ?? null },
    currency,
    usage: { users, debtors },
    invoices: invoices.map((inv) => ({
      id: inv.external_id,
      plan: inv.plan,
      months: inv.months,
      amount: Number(inv.amount),
      currency: inv.currency,
      provider: inv.provider,
      status: inv.status,
      created_at: inv.created_at.toISOString(),
      paid_at: inv.paid_at?.toISOString() ?? null,
    })),
  };
}
