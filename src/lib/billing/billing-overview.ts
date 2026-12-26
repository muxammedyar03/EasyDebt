import { settingsRepository } from "@/entities/settings/api/settings.repository";
import { prisma } from "@/lib/prisma";
import type { CurrencyCode } from "@/lib/shop-locale";

import { getAccountRootId, getAccountUsage } from "./account";
import { getPlanCatalog } from "./plan-catalog";
import type { BillingMonths, PlanCatalog } from "./plans";
import { SUBSCRIPTION_SELECT } from "./subscription";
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
  /** Billing period of a recurring subscription, in months. */
  billingMonths: BillingMonths | null;
  /** Whether the subscription renews by itself through a provider that is set up here. */
  hasRecurring: boolean;
  /** This shop is a branch: its subscription is the main shop's. */
  isBranch: boolean;
  mainShopName: string;
  currency: CurrencyCode;
  /** Usage of this shop (users, debtors) and of the account (shops). */
  usage: { users: number; debtors: number; shops: number };
  plans: PlanCatalog;
  invoices: BillingInvoiceView[];
  /** A subscription request waiting for the platform owner's approval (manual provider). */
  pendingRequest: BillingInvoiceView | null;
};

/** Everything the billing page shows for one shop (a branch sees its account's subscription). */
export async function getBillingOverview(clientId: number): Promise<BillingOverview> {
  const rootId = await getAccountRootId(clientId);
  const [row, currency, users, debtors, account, invoices, catalog, root] = await Promise.all([
    prisma.subscription.findUnique({
      where: { client_id: rootId },
      select: { ...SUBSCRIPTION_SELECT, billing_months: true, provider_subscription_id: true },
    }),
    settingsRepository.getCurrency(rootId),
    prisma.user.count({ where: { client_id: clientId, role: { not: "SUPER_ADMIN" } } }),
    prisma.debtor.count({ where: { client_id: clientId } }),
    getAccountUsage(rootId),
    prisma.billingInvoice.findMany({
      where: { client_id: rootId },
      orderBy: { created_at: "desc" },
      take: 20,
    }),
    getPlanCatalog(),
    prisma.client.findUnique({ where: { id: rootId }, select: { name: true } }),
  ]);
  const state = subscriptionState(row, new Date(), catalog);
  const months = row?.billing_months;
  const views = invoices.map((inv) => ({
    id: inv.external_id,
    plan: inv.plan,
    months: inv.months,
    amount: Number(inv.amount),
    currency: inv.currency,
    provider: inv.provider,
    status: inv.status,
    created_at: inv.created_at.toISOString(),
    paid_at: inv.paid_at?.toISOString() ?? null,
  }));
  return {
    state: { ...state, endsAt: state.endsAt?.toISOString() ?? null },
    billingMonths: months === 1 || months === 3 || months === 12 ? months : null,
    hasRecurring: Boolean(
      row?.provider && row.provider_subscription_id && row.status !== "CANCELED" && row.status !== "EXPIRED",
    ),
    isBranch: rootId !== clientId,
    mainShopName: root?.name ?? "",
    currency,
    usage: { users, debtors, shops: account.shops },
    plans: catalog,
    invoices: views.filter((inv) => !(inv.provider === "manual" && inv.status === "PENDING")),
    pendingRequest: views.find((inv) => inv.provider === "manual" && inv.status === "PENDING") ?? null,
  };
}
