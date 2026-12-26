/** Server helpers shared by the billing API routes: the account's subscription and who may change it. */
import type { JWTPayload } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import { getAccountRootId, getManagedAccountRoot } from "./account";
import type { RecurringAccount } from "./providers/types";

export async function loadAccountSubscription(clientId: number) {
  const rootId = await getAccountRootId(clientId);
  const [row, root] = await Promise.all([
    prisma.subscription.findUnique({ where: { client_id: rootId } }),
    prisma.client.findUnique({ where: { id: rootId }, select: { id: true, name: true } }),
  ]);
  return { rootId, row, shopName: root?.name ?? "" };
}

/** Billing changes belong to the account's main-shop admins (and the super admin), not branch staff. */
export async function canManageAccountBilling(session: JWTPayload, rootId: number): Promise<boolean> {
  if (session.role === "SUPER_ADMIN") return true;
  return (await getManagedAccountRoot(session.userId)) === rootId;
}

export function hasLiveRecurringSubscription(row: {
  provider: string | null;
  provider_subscription_id: string | null;
  status: string;
}): boolean {
  return Boolean(row.provider && row.provider_subscription_id && row.status !== "CANCELED" && row.status !== "EXPIRED");
}

export async function toRecurringAccount(
  row: NonNullable<Awaited<ReturnType<typeof loadAccountSubscription>>["row"]>,
  shopName: string,
  userId: number,
): Promise<RecurringAccount> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  const paidUntil =
    row.status === "TRIAL" ? row.trial_ends_at : row.status === "ACTIVE" ? row.current_period_end : null;
  return {
    subscriptionId: row.id,
    clientId: row.client_id,
    shopName,
    email: user?.email ?? null,
    providerCustomerId: row.provider_customer_id,
    providerSubscriptionId: row.provider_subscription_id,
    paidUntil,
  };
}

export function appBaseUrl(origin: string): string {
  return process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || origin;
}
