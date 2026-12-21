-- CreateTable
CREATE TABLE "debtor_daily_snapshots" (
    "id" SERIAL NOT NULL,
    "date" DATE NOT NULL,
    "total_outstanding_debt" DECIMAL(12,2) NOT NULL,
    "debts_sum" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "debts_count" INTEGER NOT NULL DEFAULT 0,
    "payments_sum" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "payments_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "client_id" INTEGER NOT NULL,

    CONSTRAINT "debtor_daily_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "debtor_daily_snapshots_client_id_date_key" ON "debtor_daily_snapshots"("client_id", "date");

-- CreateIndex
CREATE INDEX "debtor_daily_snapshots_client_id_idx" ON "debtor_daily_snapshots"("client_id");

-- AddForeignKey
ALTER TABLE "debtor_daily_snapshots" ADD CONSTRAINT "debtor_daily_snapshots_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
