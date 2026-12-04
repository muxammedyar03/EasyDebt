/**
 * Client-side HTTP helpers for debtor list actions (no UI).
 * Router.refresh / toast — chaqiruvchi komponentda.
 */

export type DebtorDeletionCounts = {
  debts: number;
  payments: number;
  reminders: number;
};

export type DeleteDebtorsResult =
  | { ok: true }
  | {
      ok: false;
      status: number;
      error: string;
      code?: string;
      counts?: DebtorDeletionCounts;
    };

async function parseDeleteResponse(response: Response): Promise<DeleteDebtorsResult> {
  if (response.ok) return { ok: true };
  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
    counts?: DebtorDeletionCounts;
  };
  return {
    ok: false,
    status: response.status,
    error: payload.error || "Qarzdorni o'chirishda xatolik yuz berdi",
    code: payload.code,
    counts: payload.counts,
  };
}

export async function deleteDebtorById(
  debtorId: number,
  options?: { force?: boolean; password?: string },
): Promise<DeleteDebtorsResult> {
  const response = await fetch(`/api/debtors/${debtorId}`, {
    method: "DELETE",
    ...(options?.force
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ force: true, password: options.password }),
        }
      : {}),
  });
  return parseDeleteResponse(response);
}

export function shouldPromptForceDelete(result: DeleteDebtorsResult, isSuperAdmin?: boolean): boolean {
  return Boolean(isSuperAdmin && !result.ok && result.status === 409 && result.code === "HAS_FINANCIAL_HISTORY");
}

export async function bulkDeleteDebtors(
  ids: number[],
  options?: { force?: boolean; password?: string },
): Promise<DeleteDebtorsResult> {
  const response = await fetch("/api/debtors/bulk-delete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(options?.force ? { ids, force: true, password: options.password } : { ids }),
  });
  return parseDeleteResponse(response);
}
