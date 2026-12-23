import { Prisma } from "@prisma/client";

export type OverdueBucket = "7-30" | "30-60" | "60-90" | "90+";
export type LastPaymentFilter = "30d" | "over30d" | "never";
export type ListFilters = {
  search?: string;
  status?: string;
  createdBy?: number;
  minDebt?: number;
  maxDebt?: number;
  /** Counted overdue days range, taken from `overdue_since` (only debtors that owe money). */
  overdueBucket?: OverdueBucket;
  lastPayment?: LastPaymentFilter;
  hasPhone?: boolean;
  /** Any number of days (inclusive): counted overdue days, and days since the last payment. */
  overdueMinDays?: number;
  overdueMaxDays?: number;
  paidMinDays?: number;
  paidMaxDays?: number;
  /** Created or paid within the last 7 days. */
  activeThisWeek?: boolean;
  /** Only debtors carrying this tag. */
  tag?: string;
  /** Owes more than their own limit, or this shop-wide limit when they have none. */
  overLimitOf?: number;
  /** Owes something, within their own limit (or this shop-wide one). */
  withinLimitOf?: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;
export const OVERDUE_BUCKET_DAYS: Record<OverdueBucket, { from: number; to: number | null }> = {
  "7-30": { from: 7, to: 30 },
  "30-60": { from: 30, to: 60 },
  "60-90": { from: 60, to: 90 },
  "90+": { from: 90, to: null },
};

/** Date limits behind the date based filters, kept separate so they can be tested without SQL. */
export function dateLimits(filters: ListFilters, now: Date = new Date()) {
  const daysAgo = (n: number) => new Date(now.getTime() - n * DAY_MS);
  const bucket = filters.overdueBucket ? OVERDUE_BUCKET_DAYS[filters.overdueBucket] : undefined;
  return {
    // overdue_since <= startedBefore  means "at least `from` days"
    overdueStartedBefore: bucket ? daysAgo(bucket.from) : undefined,
    // overdue_since > startedAfter  means "fewer than `to` days"
    overdueStartedAfter: bucket?.to ? daysAgo(bucket.to) : undefined,
    // inclusive custom day range: n days means the start is within (now - (n+1) days, now - n days]
    overdueCustomBefore: filters.overdueMinDays !== undefined ? daysAgo(filters.overdueMinDays) : undefined,
    overdueCustomAfter: filters.overdueMaxDays !== undefined ? daysAgo(filters.overdueMaxDays + 1) : undefined,
    paidCustomBefore: filters.paidMinDays !== undefined ? daysAgo(filters.paidMinDays) : undefined,
    paidCustomAfter: filters.paidMaxDays !== undefined ? daysAgo(filters.paidMaxDays + 1) : undefined,
    paidSince: filters.lastPayment === "30d" ? daysAgo(30) : undefined,
    paidBefore: filters.lastPayment === "over30d" ? daysAgo(30) : undefined,
    weekStart: filters.activeThisWeek ? daysAgo(7) : undefined,
  };
}
const escapeLike = (term: string) => term.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");

/** Build the same tenant-scoped predicate for list pages and exact counts. */
export function listPredicate(clientId: number, filters: ListFilters = {}, now: Date = new Date()): Prisma.Sql {
  if (!Number.isSafeInteger(clientId) || clientId <= 0) throw new Error("Client context required");
  const clauses: Prisma.Sql[] = [Prisma.sql`client_id = ${clientId}`];
  for (const term of filters.search?.trim().split(/\s+/).filter(Boolean) ?? []) {
    const name = `%${escapeLike(term)}%`;
    const alternatives: Prisma.Sql[] = [
      Prisma.sql`first_name ILIKE ${name}`,
      Prisma.sql`last_name ILIKE ${name}`,
      Prisma.sql`address ILIKE ${name}`,
    ];
    const digits = term.replace(/\D/g, "");
    if (digits) alternatives.push(Prisma.sql`regexp_replace(phone_number, '[^0-9]', '', 'g') LIKE ${`%${digits}%`}`);
    clauses.push(Prisma.sql`(${Prisma.join(alternatives, " OR ")})`);
  }
  if (filters.createdBy !== undefined) clauses.push(Prisma.sql`created_by = ${filters.createdBy}`);
  if (filters.status === "paid_off") clauses.push(Prisma.sql`total_debt <= 0`);
  if (filters.status === "active" || filters.status === "overdue") clauses.push(Prisma.sql`total_debt > 0`);
  if (filters.minDebt !== undefined) clauses.push(Prisma.sql`total_debt >= ${filters.minDebt}`);
  if (filters.maxDebt !== undefined) clauses.push(Prisma.sql`total_debt <= ${filters.maxDebt}`);
  const limits = dateLimits(filters, now);
  if (filters.overdueBucket) {
    clauses.push(Prisma.sql`total_debt > 0`);
    if (limits.overdueStartedBefore) clauses.push(Prisma.sql`overdue_since <= ${limits.overdueStartedBefore}`);
    if (limits.overdueStartedAfter) clauses.push(Prisma.sql`overdue_since > ${limits.overdueStartedAfter}`);
  }
  if (limits.overdueCustomBefore || limits.overdueCustomAfter) clauses.push(Prisma.sql`total_debt > 0`);
  if (limits.overdueCustomBefore) clauses.push(Prisma.sql`overdue_since <= ${limits.overdueCustomBefore}`);
  if (limits.overdueCustomAfter) clauses.push(Prisma.sql`overdue_since > ${limits.overdueCustomAfter}`);
  if (limits.paidCustomBefore) clauses.push(Prisma.sql`last_payment_date <= ${limits.paidCustomBefore}`);
  if (limits.paidCustomAfter) clauses.push(Prisma.sql`last_payment_date > ${limits.paidCustomAfter}`);
  if (filters.lastPayment === "30d") clauses.push(Prisma.sql`last_payment_date >= ${limits.paidSince}`);
  if (filters.lastPayment === "over30d") clauses.push(Prisma.sql`last_payment_date < ${limits.paidBefore}`);
  if (filters.lastPayment === "never") clauses.push(Prisma.sql`last_payment_date IS NULL`);
  if (filters.hasPhone === true) clauses.push(Prisma.sql`COALESCE(btrim(phone_number), '') <> ''`);
  if (filters.hasPhone === false) clauses.push(Prisma.sql`COALESCE(btrim(phone_number), '') = ''`);
  if (limits.weekStart)
    clauses.push(Prisma.sql`(created_at >= ${limits.weekStart} OR last_payment_date >= ${limits.weekStart})`);
  if (filters.tag) clauses.push(Prisma.sql`${filters.tag} = ANY(tags)`);
  if (filters.overLimitOf !== undefined)
    clauses.push(Prisma.sql`total_debt > COALESCE(debt_limit, ${filters.overLimitOf})`);
  if (filters.withinLimitOf !== undefined)
    clauses.push(Prisma.sql`total_debt > 0 AND total_debt <= COALESCE(debt_limit, ${filters.withinLimitOf})`);
  return Prisma.join(clauses, " AND ");
}

/** SQL identifiers and direction come only from this fixed allowlist. */
export function listOrder(sortBy?: string, sortOrder?: string): Prisma.Sql {
  let field: Prisma.Sql;
  switch (sortBy) {
    case "name":
    case "first_name":
      field = Prisma.sql`first_name`;
      break;
    case "last_name":
      field = Prisma.sql`last_name`;
      break;
    case "debt":
    case "total_debt":
      field = Prisma.sql`total_debt`;
      break;
    case "updated":
    case "updated_at":
      field = Prisma.sql`updated_at`;
      break;
    case "overdue_days":
      // More counted days = older start; debtors without a count go last either way.
      return Prisma.sql`overdue_since ${sortOrder === "asc" ? Prisma.sql`DESC` : Prisma.sql`ASC`} NULLS LAST, id ASC`;
    case "last_payment":
      return Prisma.sql`last_payment_date ${sortOrder === "asc" ? Prisma.sql`ASC` : Prisma.sql`DESC`} NULLS LAST, id ASC`;
    default:
      field = Prisma.sql`created_at`;
  }
  const direction = sortOrder === "asc" ? Prisma.sql`ASC` : Prisma.sql`DESC`;
  return Prisma.sql`${field} ${direction}, id ${direction}`;
}
export const countQuery = (where: Prisma.Sql) => Prisma.sql`SELECT count(*)::int AS total FROM debtors WHERE ${where}`;
export const idsQuery = (where: Prisma.Sql, order: Prisma.Sql, skip: number, take: number) =>
  Prisma.sql`SELECT id FROM debtors WHERE ${where} ORDER BY ${order} LIMIT ${take} OFFSET ${skip}`;
