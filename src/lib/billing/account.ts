/**
 * An account is one owner's main shop plus its extra shops (branches, Client.parent_client_id).
 * The subscription lives on the main shop and covers every shop of the account.
 */
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

type Db = Prisma.TransactionClient | typeof prisma;

/** The main shop of the account `clientId` belongs to (itself when it is a main shop). */
export async function getAccountRootId(clientId: number, db: Db = prisma): Promise<number> {
  const client = await db.client.findUnique({ where: { id: clientId }, select: { parent_client_id: true } });
  return client?.parent_client_id ?? clientId;
}

/** Prisma filter for every shop of the account whose main shop is `rootId`. */
export function accountShopsWhere(rootId: number): Prisma.ClientWhereInput {
  return { OR: [{ id: rootId }, { parent_client_id: rootId }] };
}

export async function countActiveAccountShops(rootId: number, db: Db = prisma): Promise<number> {
  return db.client.count({ where: { AND: [accountShopsWhere(rootId), { is_active: true }] } });
}

export type AccountUsage = {
  /** Active shops in the account, the main shop included. */
  shops: number;
  /** The most debtors in any one shop of the account (limits apply per shop). */
  maxDebtorsInShop: number;
  /** The most staff accounts in any one shop of the account. */
  maxUsersInShop: number;
};

export async function getAccountUsage(rootId: number, db: Db = prisma): Promise<AccountUsage> {
  const shops = await db.client.findMany({
    where: { AND: [accountShopsWhere(rootId), { is_active: true }] },
    select: {
      id: true,
      _count: { select: { debtors: true } },
      users: { where: { role: { not: "SUPER_ADMIN" } }, select: { id: true } },
    },
  });
  return {
    shops: shops.length,
    maxDebtorsInShop: Math.max(0, ...shops.map((s) => s._count.debtors)),
    maxUsersInShop: Math.max(0, ...shops.map((s) => s.users.length)),
  };
}

/**
 * The user's own account, when they may run its shops: an ADMIN of a main shop (the owner who signed
 * up, or an admin they added there). Staff of a branch only work in their branch.
 */
export async function getManagedAccountRoot(userId: number, db: Db = prisma): Promise<number | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { role: true, client_id: true, client: { select: { parent_client_id: true } } },
  });
  if (!user || user.role !== "ADMIN" || user.client.parent_client_id !== null) return null;
  return user.client_id;
}
