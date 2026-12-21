import { SHOP_PROFILE_KEYS, shopProfileFromRows, type ShopProfile } from "@/lib/shop-profile";
import { prisma } from "@/lib/prisma";
import { DEBTOR_ENTRY_MODE_SETTING_KEY, parseDebtorEntryMode, type DebtorEntryMode } from "@/lib/debtor-entry-mode";
import { STORE_NAME_SETTING_KEY } from "@/lib/store-name";
import {
  CURRENCY_SETTING_KEY,
  TIME_ZONE_SETTING_KEY,
  parseCurrency,
  parseTimeZone,
  type CurrencyCode,
} from "@/lib/shop-locale";
import type { Prisma, PrismaClient } from "@prisma/client";

type TxClient = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

/**
 * Settings entity – API (repository).
 * Data access for Settings; only Prisma queries, no business logic.
 * Unique key is [client_id, key].
 */
export class SettingsRepository {
  async findByKey(clientId: number, key: string, tx?: TxClient) {
    const client = tx ?? prisma;
    return client.settings.findUnique({
      where: { client_id_key: { client_id: clientId, key } },
    });
  }

  async findMany(clientId: number, where?: Omit<Prisma.SettingsWhereInput, "client_id">, tx?: TxClient) {
    const client = tx ?? prisma;
    return client.settings.findMany({
      where: { ...where, client_id: clientId },
    });
  }

  async upsert(
    clientId: number,
    key: string,
    value: string,
    tx?: TxClient,
  ): Promise<{ id: number; key: string; value: string; client_id: number; created_at: Date; updated_at: Date }> {
    const client = tx ?? prisma;
    return client.settings.upsert({
      where: { client_id_key: { client_id: clientId, key } },
      update: { value },
      create: { client_id: clientId, key, value },
    });
  }

  /** Default 2_000_000 if not set */
  async getDebtLimit(clientId: number, tx?: TxClient): Promise<number> {
    const row = await this.findByKey(clientId, "debt_limit", tx);
    return row ? parseFloat(row.value) : 2000000;
  }

  /** Default 45 if not set */
  async getOverdueDays(clientId: number, tx?: TxClient): Promise<number> {
    const row = await this.findByKey(clientId, "overdue_days", tx);
    return row ? parseInt(row.value, 10) : 45;
  }

  /** Empty string if not set; callers fall back to the client name. */
  async getStoreName(clientId: number, tx?: TxClient): Promise<string> {
    const row = await this.findByKey(clientId, STORE_NAME_SETTING_KEY, tx);
    return row?.value.trim() ?? "";
  }

  /** Default UZS if not set or not recognised. */
  async getCurrency(clientId: number, tx?: TxClient): Promise<CurrencyCode> {
    const row = await this.findByKey(clientId, CURRENCY_SETTING_KEY, tx);
    return parseCurrency(row?.value);
  }

  /** Default Asia/Tashkent if not set or not recognised. */
  async getTimeZone(clientId: number, tx?: TxClient): Promise<string> {
    const row = await this.findByKey(clientId, TIME_ZONE_SETTING_KEY, tx);
    return parseTimeZone(row?.value);
  }

  /** Both locale settings with one query. */
  async getShopLocale(clientId: number, tx?: TxClient): Promise<{ currency: CurrencyCode; timeZone: string }> {
    const rows = await this.findMany(clientId, { key: { in: [CURRENCY_SETTING_KEY, TIME_ZONE_SETTING_KEY] } }, tx);
    const value = (key: string) => rows.find((row) => row.key === key)?.value;
    return {
      currency: parseCurrency(value(CURRENCY_SETTING_KEY)),
      timeZone: parseTimeZone(value(TIME_ZONE_SETTING_KEY)),
    };
  }

  /** Country, payment methods, receipt and public-page details, with one query. */
  async getShopProfile(clientId: number, tx?: TxClient): Promise<ShopProfile> {
    const rows = await this.findMany(clientId, { key: { in: [...SHOP_PROFILE_KEYS] } }, tx);
    return shopProfileFromRows(rows);
  }

  /** Default "standard" (Method 1) if not set */
  async getDebtorEntryMode(clientId: number, tx?: TxClient): Promise<DebtorEntryMode> {
    const row = await this.findByKey(clientId, DEBTOR_ENTRY_MODE_SETTING_KEY, tx);
    return parseDebtorEntryMode(row?.value);
  }
}

export const settingsRepository = new SettingsRepository();
