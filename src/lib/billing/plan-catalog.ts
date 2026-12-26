/**
 * Server-side plan catalog: the defaults from plans.ts with the super admin's edits (billing_plans
 * table) on top. Read through a short cache because limits are checked on many write requests.
 */
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { CURRENCY_CODES, type CurrencyCode } from "@/lib/shop-locale";

import { PLAN_IDS, PLANS, type Plan, type PlanCatalog, type PlanId } from "./plans";

// Short, because each route bundle keeps its own copy of this cache: an edit reaches every page within it.
const CACHE_MS = 10_000;
let cached: { at: number; catalog: PlanCatalog } | null = null;

type PlanRow = {
  id: string;
  monthly_price: Prisma.JsonValue;
  max_users: number | null;
  max_debtors: number | null;
  max_shops: number | null;
  is_active: boolean;
  highlighted: boolean;
};

function priceFromJson(value: Prisma.JsonValue, fallback: Record<CurrencyCode, number>): Record<CurrencyCode, number> {
  const out = { ...fallback };
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const code of CURRENCY_CODES) {
      const amount = (value as Record<string, unknown>)[code];
      if (typeof amount === "number" && Number.isFinite(amount) && amount >= 0) out[code] = amount;
    }
  }
  return out;
}

export function mergePlanRow(defaults: Plan, row: PlanRow | undefined): Plan {
  if (!row) return { ...defaults, active: defaults.active ?? true };
  return {
    id: defaults.id,
    monthlyPrice: priceFromJson(row.monthly_price, defaults.monthlyPrice),
    limits: { maxUsers: row.max_users, maxDebtors: row.max_debtors, maxShops: row.max_shops },
    highlighted: row.highlighted,
    active: row.is_active,
  };
}

export async function getPlanCatalog(): Promise<PlanCatalog> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.catalog;
  let rows: PlanRow[] = [];
  try {
    rows = await prisma.billingPlan.findMany();
  } catch (error) {
    // The table may not exist yet right after a deploy, before migrations run: fall back to defaults.
    console.error("Plan catalog read failed, using defaults:", error);
  }
  const byId = new Map(rows.map((r) => [r.id, r]));
  const catalog = Object.fromEntries(PLAN_IDS.map((id) => [id, mergePlanRow(PLANS[id], byId.get(id))])) as PlanCatalog;
  cached = { at: Date.now(), catalog };
  return catalog;
}

export function invalidatePlanCatalog() {
  cached = null;
}

export type PlanEdit = {
  monthlyPrice: Record<CurrencyCode, number>;
  maxUsers: number | null;
  maxDebtors: number | null;
  maxShops: number | null;
  active: boolean;
  highlighted: boolean;
};

export async function savePlan(id: PlanId, edit: PlanEdit, userId: number) {
  const data = {
    monthly_price: edit.monthlyPrice,
    max_users: edit.maxUsers,
    max_debtors: edit.maxDebtors,
    max_shops: edit.maxShops,
    is_active: edit.active,
    highlighted: edit.highlighted,
    updated_by: userId,
  };
  const saved = await prisma.billingPlan.upsert({ where: { id }, update: data, create: { id, ...data } });
  invalidatePlanCatalog();
  return saved;
}
