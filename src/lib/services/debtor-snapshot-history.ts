import { COMPANY_TIME_ZONE } from "../company-report-date";

/**
 * Fills the missing PAST days of the debtor history in one statement.
 *  $1 = client id, $2 = today's business date. Today is written separately with exact live numbers.
 * Existing rows are never touched (DO NOTHING), so history recorded on the day stays as it was
 * even if debtors or entries are deleted later.
 * Outstanding debt = net sum of every ledger row (reversal rows are negative); the per-day
 * "added" figures only count entries that were not cancelled.
 * Prisma timestamps are UTC timestamp WITHOUT time zone, hence the two conversions.
 */
const day = (column: string) => `((${column} AT TIME ZONE 'UTC') AT TIME ZONE '${COMPANY_TIME_ZONE}')::date`;

export const backfillDebtorSnapshotsSql = `
WITH ledger AS (
  SELECT ${day("d.created_at")} AS day, d.amount AS net_debt, 0::numeric AS net_payment,
         CASE WHEN d.reverses_debt_id IS NULL AND NOT EXISTS (
           SELECT 1 FROM debts r WHERE r.client_id = d.client_id AND r.reverses_debt_id = d.id
         ) THEN d.amount ELSE 0 END AS added_debt,
         0::numeric AS added_payment,
         CASE WHEN d.reverses_debt_id IS NULL AND NOT EXISTS (
           SELECT 1 FROM debts r WHERE r.client_id = d.client_id AND r.reverses_debt_id = d.id
         ) THEN 1 ELSE 0 END AS debt_count,
         0 AS payment_count
  FROM debts d WHERE d.client_id = $1
  UNION ALL
  SELECT ${day("p.created_at")}, 0::numeric, p.amount,
         0::numeric,
         CASE WHEN p.reverses_payment_id IS NULL AND NOT EXISTS (
           SELECT 1 FROM payments r WHERE r.client_id = p.client_id AND r.reverses_payment_id = p.id
         ) THEN p.amount ELSE 0 END,
         0,
         CASE WHEN p.reverses_payment_id IS NULL AND NOT EXISTS (
           SELECT 1 FROM payments r WHERE r.client_id = p.client_id AND r.reverses_payment_id = p.id
         ) THEN 1 ELSE 0 END
  FROM payments p WHERE p.client_id = $1
), daily AS (
  SELECT day, SUM(net_debt) AS net_debt, SUM(net_payment) AS net_payment,
         SUM(added_debt) AS added_debt, SUM(added_payment) AS added_payment,
         SUM(debt_count)::int AS debt_count, SUM(payment_count)::int AS payment_count
  FROM ledger GROUP BY day
), days AS (
  SELECT g::date AS day
  FROM (SELECT MIN(day) AS first_day FROM daily) b,
       generate_series(b.first_day, $2::date, interval '1 day') g
  WHERE b.first_day IS NOT NULL
), balances AS (
  SELECT days.day,
         SUM(COALESCE(daily.net_debt, 0) - COALESCE(daily.net_payment, 0))
           OVER (ORDER BY days.day ROWS UNBOUNDED PRECEDING) AS outstanding,
         COALESCE(daily.added_debt, 0) AS debts_sum,
         COALESCE(daily.added_payment, 0) AS payments_sum,
         COALESCE(daily.debt_count, 0) AS debts_count,
         COALESCE(daily.payment_count, 0) AS payments_count
  FROM days LEFT JOIN daily ON daily.day = days.day
)
INSERT INTO debtor_daily_snapshots
  (client_id, date, total_outstanding_debt, debts_sum, payments_sum, debts_count, payments_count,
   created_at, updated_at)
SELECT $1, day, outstanding, debts_sum, payments_sum, debts_count, payments_count,
       (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'), (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
FROM balances WHERE day < $2::date
ON CONFLICT (client_id, date) DO NOTHING
`;
