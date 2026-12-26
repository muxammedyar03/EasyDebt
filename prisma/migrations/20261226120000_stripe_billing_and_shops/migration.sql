-- Extra shops (branches) of an account point to the account's main shop.
ALTER TABLE "clients" ADD COLUMN "parent_client_id" INTEGER;
CREATE INDEX "clients_parent_client_id_idx" ON "clients"("parent_client_id");
ALTER TABLE "clients" ADD CONSTRAINT "clients_parent_client_id_fkey" FOREIGN KEY ("parent_client_id") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Recurring (Stripe) subscriptions.
ALTER TABLE "subscriptions" ADD COLUMN "provider" TEXT,
ADD COLUMN "provider_customer_id" TEXT,
ADD COLUMN "provider_subscription_id" TEXT,
ADD COLUMN "billing_months" INTEGER,
ADD COLUMN "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "subscriptions_provider_customer_id_key" ON "subscriptions"("provider_customer_id");
CREATE UNIQUE INDEX "subscriptions_provider_subscription_id_key" ON "subscriptions"("provider_subscription_id");

-- Super admin's plan edits.
CREATE TABLE "billing_plans" (
    "id" TEXT NOT NULL,
    "monthly_price" JSONB NOT NULL,
    "max_users" INTEGER,
    "max_debtors" INTEGER,
    "max_shops" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "highlighted" BOOLEAN NOT NULL DEFAULT false,
    "updated_by" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "billing_plans_pkey" PRIMARY KEY ("id")
);
