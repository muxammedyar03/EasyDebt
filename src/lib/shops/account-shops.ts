/** Shop (magazin) management for an account: list, create, rename, switch off/on. */
import type { JWTPayload } from "@/lib/auth";
import { accountShopsWhere, getAccountRootId, getManagedAccountRoot } from "@/lib/billing/account";
import { seedClientSettings, slugifyClientName } from "@/lib/clients/seed-client-settings";
import { prisma } from "@/lib/prisma";
import { CURRENCY_SETTING_KEY, TIME_ZONE_SETTING_KEY, type CurrencyCode } from "@/lib/shop-locale";

export type AccountShop = {
  id: number;
  name: string;
  is_active: boolean;
  is_main: boolean;
  currency: string | null;
  debtors: number;
  users: number;
  created_at: string;
};

/**
 * The account whose shops this session may manage: a main-shop admin's own account, or for the super
 * admin the account of the shop they have open. Null for everyone else (branch staff, cashiers).
 */
export async function managedAccountFor(session: JWTPayload): Promise<number | null> {
  if (session.role === "SUPER_ADMIN") return getAccountRootId(session.clientId);
  return getManagedAccountRoot(session.userId);
}

export async function listAccountShops(rootId: number): Promise<AccountShop[]> {
  const shops = await prisma.client.findMany({
    where: accountShopsWhere(rootId),
    orderBy: [{ parent_client_id: { sort: "asc", nulls: "first" } }, { created_at: "asc" }],
    select: {
      id: true,
      name: true,
      is_active: true,
      parent_client_id: true,
      created_at: true,
      _count: { select: { debtors: true } },
      users: { where: { role: { not: "SUPER_ADMIN" } }, select: { id: true } },
      settings: { where: { key: CURRENCY_SETTING_KEY }, select: { value: true } },
    },
  });
  return shops.map((s) => ({
    id: s.id,
    name: s.name,
    is_active: s.is_active,
    is_main: s.parent_client_id === null,
    currency: s.settings[0]?.value ?? null,
    debtors: s._count.debtors,
    users: s.users.length,
    created_at: s.created_at.toISOString(),
  }));
}

async function uniqueSlug(tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0], name: string) {
  const base = slugifyClientName(name);
  let slug = base;
  for (let n = 1; await tx.client.findUnique({ where: { slug }, select: { id: true } }); n++) slug = `${base}-${n}`;
  return slug;
}

/** New extra shop of the account, with the main shop's time zone and the chosen (or main shop's) currency. */
export async function createAccountShop(rootId: number, name: string, currency: CurrencyCode | null, userId: number) {
  return prisma.$transaction(async (tx) => {
    const rootSettings = await tx.settings.findMany({
      where: { client_id: rootId, key: { in: [CURRENCY_SETTING_KEY, TIME_ZONE_SETTING_KEY] } },
      select: { key: true, value: true },
    });
    const inherited = new Map(rootSettings.map((s) => [s.key, s.value]));
    const client = await tx.client.create({
      data: { name, slug: await uniqueSlug(tx, name), is_active: true, parent_client_id: rootId },
    });
    await seedClientSettings(client.id, tx);
    const settings = [
      { key: CURRENCY_SETTING_KEY, value: currency ?? inherited.get(CURRENCY_SETTING_KEY) },
      { key: TIME_ZONE_SETTING_KEY, value: inherited.get(TIME_ZONE_SETTING_KEY) },
    ].filter((s): s is { key: string; value: string } => Boolean(s.value));
    if (settings.length > 0) {
      await tx.settings.createMany({
        data: settings.map((s) => ({ client_id: client.id, ...s })),
        skipDuplicates: true,
      });
    }
    // Logged on the main shop, where the owner looks for account changes.
    await tx.auditLog.create({
      data: {
        client_id: rootId,
        user_id: userId,
        action: "CREATE",
        entity_type: "CLIENT",
        entity_id: client.id,
        new_value: { id: client.id, name: client.name, parent_client_id: rootId },
        description: `Yangi magazin qo'shildi: ${client.name}`,
      },
    });
    return client;
  });
}
