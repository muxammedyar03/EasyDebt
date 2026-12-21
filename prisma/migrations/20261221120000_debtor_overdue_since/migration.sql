-- Date the day counter started from; null when nothing is owed.
-- It is filled by the overdue check, which recalculates every debtor when it runs.
ALTER TABLE "debtors" ADD COLUMN "overdue_since" TIMESTAMP(3);
CREATE INDEX "debtors_overdue_since_idx" ON "debtors"("overdue_since");
