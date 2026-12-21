import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import type { JWTPayload } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "./permissions";
import { takeSensitiveAttempt } from "./rate-limit";
import { serializableTransaction } from "./serializable";

export type DeletionHistoryCounts = {
  debts: number;
  payments: number;
  reminders: number;
};

export class RecordDeletionError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly counts?: DeletionHistoryCounts;

  constructor(
    message: string,
    options?: {
      status?: number;
      code?: string;
      counts?: DeletionHistoryCounts;
    },
  ) {
    super(message);
    this.status = options?.status ?? 409;
    this.code = options?.code;
    this.counts = options?.counts;
  }
}

async function lockTargetRows(
  tx: Prisma.TransactionClient,
  kind: "debtor" | "company",
  clientId: number,
  ids: number[],
) {
  const table = kind === "debtor" ? "debtors" : "companies";
  const locked = await tx.$queryRaw<Array<{ id: number }>>(Prisma.sql`
    SELECT id FROM ${Prisma.raw(table)} WHERE client_id=${clientId} AND id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`);
  if (locked.length !== ids.length) throw new RecordDeletionError("Records not found in current shop");
}

export async function deleteEmptyRecords(kind: "debtor" | "company", clientId: number, ids: number[], actorId: number) {
  return serializableTransaction(async (tx) => {
    await lockTargetRows(tx, kind, clientId, ids);
    const where =
      kind === "debtor"
        ? { debtor_id: { in: ids }, client_id: clientId }
        : { company_id: { in: ids }, client_id: clientId };
    if (kind === "debtor") {
      const [debts, payments, reminders] = await Promise.all([
        tx.debt.count({ where }),
        tx.payment.count({ where }),
        tx.paymentReminder.count({ where }),
      ]);
      // Reminders are only scheduled follow-ups, so they do not count as history and go with the debtor.
      if (debts + payments > 0) {
        throw new RecordDeletionError("Records with financial history cannot be deleted without confirmation", {
          code: "HAS_FINANCIAL_HISTORY",
          counts: { debts, payments, reminders },
        });
      }
    } else {
      const count = (await tx.companyDebt.count({ where })) + (await tx.companyPayment.count({ where }));
      if (count) throw new RecordDeletionError("Records with financial history or reminders cannot be deleted");
    }
    const subjects =
      kind === "debtor"
        ? (
            await tx.debtor.findMany({
              where: { id: { in: ids }, client_id: clientId },
              select: { id: true, first_name: true, last_name: true },
            })
          ).map((row) => ({ id: row.id, name: `${row.first_name} ${row.last_name}`.trim() }))
        : await tx.company.findMany({
            where: { id: { in: ids }, client_id: clientId },
            select: { id: true, name: true },
          });
    if (kind === "debtor") {
      await tx.paymentReminder.deleteMany({ where });
      await tx.notification.deleteMany({ where });
      await tx.debtor.deleteMany({ where: { id: { in: ids }, client_id: clientId } });
    } else await tx.company.deleteMany({ where: { id: { in: ids }, client_id: clientId } });
    await tx.auditLog.create({
      data: {
        client_id: clientId,
        user_id: actorId,
        action: "DELETE",
        entity_type: kind.toUpperCase(),
        old_value: { ids, subjects },
      },
    });
  });
}

/**
 * Permanently deletes debtors along with their debts, payments, reminders, and notifications
 * within the current tenant. Callers must first pass `verifyForceDeleteActor`.
 */
export async function forceDeleteDebtors(clientId: number, ids: number[], actorId: number) {
  return serializableTransaction(async (tx) => {
    await lockTargetRows(tx, "debtor", clientId, ids);
    const where = { debtor_id: { in: ids }, client_id: clientId };

    const [subjects, debtsCount, paymentsCount, remindersCount] = await Promise.all([
      tx.debtor.findMany({
        where: { id: { in: ids }, client_id: clientId },
        select: { id: true, external_id: true, first_name: true, last_name: true, total_debt: true },
      }),
      tx.debt.count({ where }),
      tx.payment.count({ where }),
      tx.paymentReminder.count({ where }),
    ]);

    // Clear self-referential reversal links first so deleting debts/payments cannot hit NoAction FK checks.
    await tx.debt.updateMany({
      where: { ...where, reverses_debt_id: { not: null } },
      data: { reverses_debt_id: null },
    });
    await tx.debt.deleteMany({ where });

    await tx.payment.updateMany({
      where: { ...where, reverses_payment_id: { not: null } },
      data: { reverses_payment_id: null },
    });
    await tx.payment.deleteMany({ where });

    await tx.paymentReminder.deleteMany({ where });
    await tx.notification.deleteMany({ where });
    await tx.debtor.deleteMany({ where: { id: { in: ids }, client_id: clientId } });

    await tx.auditLog.create({
      data: {
        client_id: clientId,
        user_id: actorId,
        action: "DELETE",
        entity_type: "DEBTOR",
        old_value: {
          ids,
          subjects: subjects.map((row) => ({
            id: row.id,
            name: `${row.first_name} ${row.last_name}`.trim(),
            total_debt: row.total_debt.toString(),
          })),
          force: true,
          deleted_counts: {
            debts: debtsCount,
            payments: paymentsCount,
            reminders: remindersCount,
          },
        },
        description: `Majburiy o'chirish: ${subjects.length} ta qarzdor (${debtsCount} qarz, ${paymentsCount} to'lov, ${remindersCount} eslatma)`,
      },
    });

    return {
      externalIds: subjects.map((s) => s.external_id),
      deletedCounts: {
        debtors: subjects.length,
        debts: debtsCount,
        payments: paymentsCount,
        reminders: remindersCount,
      },
    };
  });
}

/**
 * Verifies that the caller is an active ADMIN or SUPER_ADMIN with a valid current password
 * and is within the sensitive-action rate limit before deleting a debtor that has history.
 */
export async function verifyForceDeleteActor(session: JWTPayload, password: string | undefined) {
  if (!can(session, "records.delete")) {
    throw new RecordDeletionError("You are not allowed to delete records with history", { status: 403 });
  }
  if (typeof password !== "string" || password.length === 0 || password.length > 4096) {
    throw new RecordDeletionError("Password is required for force delete", { status: 400 });
  }
  if (!(await takeSensitiveAttempt(session.userId, "delete"))) {
    throw new RecordDeletionError("Too many attempts", { status: 429 });
  }
  const actor = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true, is_active: true, password: true },
  });
  const allowedRole = actor?.role === "ADMIN" || actor?.role === "SUPER_ADMIN";
  if (!actor?.is_active || !allowedRole || !(await bcrypt.compare(password, actor.password))) {
    throw new RecordDeletionError("Invalid password", { status: 403 });
  }
}

export function recordDeletionErrorResponse(error: RecordDeletionError) {
  return {
    body: {
      error: error.message,
      ...(error.code ? { code: error.code } : {}),
      ...(error.counts ? { counts: error.counts } : {}),
    },
    status: error.status,
  };
}
