import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { backfillDebtorSnapshotsSql } from "../../src/lib/services/debtor-snapshot-history";

/** Ledger with a cancelled debt, another shop's data and an already recorded day. */
async function main() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE debts (id serial primary key, client_id int, amount numeric(10,2), created_at timestamp, reverses_debt_id int);
    CREATE TABLE payments (id serial primary key, client_id int, amount numeric(10,2), created_at timestamp, reverses_payment_id int);
    CREATE TABLE debtor_daily_snapshots (id serial primary key, client_id int, date date, total_outstanding_debt numeric(12,2),
      debts_sum numeric(12,2), payments_sum numeric(12,2), debts_count int, payments_count int, created_at timestamp, updated_at timestamp,
      UNIQUE (client_id, date));
    INSERT INTO debts (client_id, amount, created_at, reverses_debt_id) VALUES
      (1, 1000, '2026-12-10 08:00', NULL), (1, 300, '2026-12-10 09:00', NULL), (1, -300, '2026-12-12 09:00', 2),
      (1, 200, '2026-12-13 09:00', NULL), (2, 999, '2026-12-10 09:00', NULL);
    INSERT INTO payments (client_id, amount, created_at, reverses_payment_id) VALUES (1, 400, '2026-12-11 10:00', NULL);
    INSERT INTO debtor_daily_snapshots (client_id, date, total_outstanding_debt, debts_sum, payments_sum, debts_count, payments_count)
      VALUES (1, '2026-12-13', 777, 0, 0, 0, 0);
  `);
  const run = () => db.query(backfillDebtorSnapshotsSql, [1, "2026-12-15", "Asia/Tashkent"]);
  await run();
  const rows = (
    await db.query<{ date: string; out: string }>(
      "SELECT date::text, total_outstanding_debt::text AS out FROM debtor_daily_snapshots WHERE client_id = 1 ORDER BY date",
    )
  ).rows;
  assert.deepEqual(
    rows.map((r) => [r.date, r.out]),
    [
      ["2026-12-10", "1300.00"],
      ["2026-12-11", "900.00"],
      ["2026-12-12", "600.00"], // the 300 debt was cancelled
      ["2026-12-13", "777.00"], // recorded on the day, must not be rewritten
      ["2026-12-14", "800.00"],
    ],
  );
  const first = (
    await db.query<{ ds: string; dc: number }>(
      "SELECT debts_sum::text AS ds, debts_count AS dc FROM debtor_daily_snapshots WHERE client_id = 1 AND date = '2026-12-10'",
    )
  ).rows[0];
  assert.deepEqual(first, { ds: "1000.00", dc: 1 }, "cancelled entries are not counted as added debt");
  await run();
  assert.equal(
    (await db.query("SELECT 1 FROM debtor_daily_snapshots WHERE client_id = 1")).rows.length,
    5,
    "idempotent",
  );
  assert.equal(
    (await db.query("SELECT 1 FROM debtor_daily_snapshots WHERE client_id = 2")).rows.length,
    0,
    "tenant scoped",
  );
  console.log("debtor snapshot history ok");
}
main().catch((error) => {
  console.error(error);
  process.exit(1);
});
