import { prisma } from "@/lib/prisma";
import { OWNER_PHONE_SETTING_KEY } from "@/lib/clients/registration";

export type SubscriptionRequestView = {
  id: string;
  number: string;
  shop: string;
  owner: string;
  phone: string | null;
  plan: string;
  months: number;
  amount: number;
  currency: string;
  status: "PENDING" | "PAID" | "FAILED" | "CANCELED";
  note: string | null;
  created_at: string;
  reviewed_at: string | null;
};

/** Pending requests first, then the latest reviewed ones. */
export async function listSubscriptionRequests(): Promise<SubscriptionRequestView[]> {
  const [pending, recent] = await Promise.all([
    prisma.billingInvoice.findMany({
      where: { provider: "manual", status: "PENDING" },
      orderBy: { created_at: "asc" },
      include: { client: { select: { name: true } } },
    }),
    prisma.billingInvoice.findMany({
      where: { provider: "manual", status: { not: "PENDING" } },
      orderBy: { updated_at: "desc" },
      take: 30,
      include: { client: { select: { name: true } } },
    }),
  ]);
  const rows = [...pending, ...recent];
  const ownerIds = [...new Set(rows.map((r) => r.created_by).filter((id): id is number => id !== null))];
  const clientIds = [...new Set(rows.map((r) => r.client_id))];
  const [owners, phones] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: ownerIds } },
      select: { id: true, first_name: true, last_name: true, username: true },
    }),
    prisma.settings.findMany({
      where: { client_id: { in: clientIds }, key: OWNER_PHONE_SETTING_KEY },
      select: { client_id: true, value: true },
    }),
  ]);
  const ownerById = new Map(owners.map((o) => [o.id, o]));
  const phoneByClient = new Map(phones.map((p) => [p.client_id, p.value]));
  return rows.map((r) => {
    const owner = r.created_by ? ownerById.get(r.created_by) : undefined;
    return {
      id: r.external_id,
      number: r.external_id.slice(0, 8).toUpperCase(),
      shop: r.client.name,
      owner: owner ? [owner.first_name, owner.last_name].filter(Boolean).join(" ") || owner.username : "-",
      phone: phoneByClient.get(r.client_id) ?? null,
      plan: r.plan,
      months: r.months,
      amount: Number(r.amount),
      currency: r.currency,
      status: r.status,
      note: r.review_note,
      created_at: r.created_at.toISOString(),
      reviewed_at: r.reviewed_at?.toISOString() ?? null,
    };
  });
}
