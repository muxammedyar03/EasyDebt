CREATE TABLE "telegram_bot_config" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "token_ciphertext" TEXT,
  "bot_username" TEXT,
  "superadmin_chat_id" TEXT,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "updated_by" INTEGER,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "telegram_bot_config_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "telegram_bot_config_singleton_check" CHECK ("id" = 1)
);

CREATE TABLE "telegram_client_settings" (
  "id" SERIAL NOT NULL,
  "client_id" INTEGER NOT NULL,
  "chat_id" TEXT,
  "event_types" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "backup_mode" TEXT NOT NULL DEFAULT 'OFF',
  "backup_time" TEXT NOT NULL DEFAULT '02:00',
  "last_audit_id" INTEGER NOT NULL DEFAULT 0,
  "last_notification_id" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "telegram_client_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "telegram_client_settings_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "telegram_client_settings_backup_mode_check" CHECK ("backup_mode" IN ('OFF', 'SHOP', 'SUPERADMIN', 'BOTH')),
  CONSTRAINT "telegram_client_settings_backup_time_check" CHECK ("backup_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  CONSTRAINT "telegram_client_settings_event_types_array_check" CHECK (jsonb_typeof("event_types") = 'array')
);
CREATE UNIQUE INDEX "telegram_client_settings_client_id_key" ON "telegram_client_settings"("client_id");
CREATE INDEX "telegram_client_settings_client_id_idx" ON "telegram_client_settings"("client_id");

CREATE TABLE "telegram_deliveries" (
  "id" SERIAL NOT NULL,
  "client_id" INTEGER NOT NULL,
  "kind" TEXT NOT NULL DEFAULT 'MESSAGE',
  "source_type" TEXT NOT NULL,
  "source_id" TEXT NOT NULL,
  "dedupe_key" TEXT NOT NULL,
  "event_type" TEXT,
  "chat_id" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "file_path" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "available_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lease_token" UUID,
  "locked_until" TIMESTAMP(3),
  "last_error" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sent_at" TIMESTAMP(3),
  CONSTRAINT "telegram_deliveries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "telegram_deliveries_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "telegram_deliveries_kind_check" CHECK ("kind" IN ('MESSAGE', 'BACKUP', 'TEST')),
  CONSTRAINT "telegram_deliveries_status_check" CHECK ("status" IN ('PENDING', 'SENDING', 'SENT', 'FAILED', 'CANCELLED'))
);
CREATE UNIQUE INDEX "telegram_deliveries_client_id_dedupe_key_key" ON "telegram_deliveries"("client_id", "dedupe_key");
CREATE INDEX "telegram_deliveries_status_available_at_locked_until_idx" ON "telegram_deliveries"("status", "available_at", "locked_until");
CREATE INDEX "telegram_deliveries_client_id_idx" ON "telegram_deliveries"("client_id");
