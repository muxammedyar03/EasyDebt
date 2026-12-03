import { saveOfflineMutation } from "@/lib/offline/client-offline-sync";
import { offlineSyncService } from "@/lib/services/offline-sync.service";
import { debtorOfflineRepository } from "@/entities/debtor/api/debtor-offline.repository";

/**
 * Client-side API: create debtor (and optional initial debt) via POST /api/debtors.
 */
export type CreateDebtorDebtItemPayload = {
  amount: number;
  description?: string | null;
};

export type CreateDebtorPayload = {
  first_name: string;
  last_name: string;
  phone_number?: string | null;
  address?: string | null;
  debt_amount?: number | null;
  debt_description?: string | null;
  debts?: CreateDebtorDebtItemPayload[];
};

export type CreateDebtorResult = { id: number; external_id: string; first_name: string; last_name: string /* ... */ };

export type CreateDebtorsBatchResult = {
  debtors: CreateDebtorResult[];
  count: number;
};

function queueOfflineDebtor(payload: CreateDebtorPayload, idSeed: number, upsertLocal: boolean): CreateDebtorResult {
  const label = `Qarzdor: ${payload.first_name} ${payload.last_name}`;
  saveOfflineMutation("debtor", payload as Record<string, unknown>, label);
  void offlineSyncService.recordOfflineAction("debtor", payload as Record<string, unknown>, label);
  const externalId = `offline-${idSeed}`;

  if (upsertLocal) {
    const nowIso = new Date().toISOString();
    const offlineDebts =
      payload.debts && payload.debts.length > 0
        ? payload.debts.map((item, idx) => ({
            id: idSeed + 1 + idx,
            debtor_id: idSeed,
            amount: item.amount,
            description: item.description || null,
            created_at: nowIso,
          }))
        : payload.debt_amount
          ? [
              {
                id: idSeed + 1,
                debtor_id: idSeed,
                amount: payload.debt_amount,
                description: payload.debt_description || null,
                created_at: nowIso,
              },
            ]
          : [];
    const totalDebt = offlineDebts.reduce((sum, item) => sum + item.amount, 0);

    void debtorOfflineRepository.upsertDebtor({
      id: idSeed,
      external_id: externalId,
      first_name: payload.first_name,
      last_name: payload.last_name,
      phone_number: payload.phone_number || null,
      address: payload.address || null,
      total_debt: totalDebt,
      is_overdue: false,
      created_at: nowIso,
      updated_at: nowIso,
      debts: offlineDebts,
      payments: [],
    });
  }

  return {
    id: idSeed,
    external_id: externalId,
    first_name: payload.first_name,
    last_name: payload.last_name,
  };
}

export async function createDebtor(payload: CreateDebtorPayload): Promise<CreateDebtorResult> {
  if (typeof window !== "undefined" && !navigator.onLine) {
    return queueOfflineDebtor(payload, Date.now(), true);
  }

  try {
    const response = await fetch("/api/debtors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error((errorData as { error?: string }).error || "Qarzdor qo'shishda xatolik yuz berdi");
    }

    return response.json();
  } catch (err) {
    if (typeof window !== "undefined" && !navigator.onLine) {
      return queueOfflineDebtor(payload, Date.now(), false);
    }
    throw err;
  }
}

export async function createDebtorsBatch(payloads: CreateDebtorPayload[]): Promise<CreateDebtorsBatchResult> {
  if (payloads.length === 0) {
    throw new Error("Kamida bitta qarzdor kiritish shart");
  }

  if (typeof window !== "undefined" && !navigator.onLine) {
    const baseId = Date.now();
    const debtors = payloads.map((payload, idx) => queueOfflineDebtor(payload, baseId + idx * 1000, true));
    return { debtors, count: debtors.length };
  }

  try {
    const response = await fetch("/api/debtors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ debtors: payloads }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error((errorData as { error?: string }).error || "Qarzdor qo'shishda xatolik yuz berdi");
    }

    return response.json();
  } catch (err) {
    if (typeof window !== "undefined" && !navigator.onLine) {
      const baseId = Date.now();
      const debtors = payloads.map((payload, idx) => queueOfflineDebtor(payload, baseId + idx * 1000, false));
      return { debtors, count: debtors.length };
    }
    throw err;
  }
}
