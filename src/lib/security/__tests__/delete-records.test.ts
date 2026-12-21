import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { serializableTransaction } from "../serializable";
import { takeSensitiveAttempt } from "../rate-limit";
import { deleteEmptyRecords, forceDeleteDebtors, RecordDeletionError, verifyForceDeleteActor } from "../delete-records";

jest.mock("bcryptjs", () => ({ compare: jest.fn() }));
jest.mock("../serializable", () => ({ serializableTransaction: jest.fn() }));
jest.mock("../rate-limit", () => ({ takeSensitiveAttempt: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: jest.fn() },
  },
}));

describe("delete-records", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("deleteEmptyRecords includes HAS_FINANCIAL_HISTORY code and counts when debtor has history", async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 10 }]),
      debt: { count: jest.fn().mockResolvedValue(2) },
      payment: { count: jest.fn().mockResolvedValue(1) },
      paymentReminder: { count: jest.fn().mockResolvedValue(1) },
      debtor: { deleteMany: jest.fn() },
    };
    jest.mocked(serializableTransaction).mockImplementation(async (fn) => fn(tx as never));

    let caught: unknown;
    try {
      await deleteEmptyRecords("debtor", 5, [10], 99);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(RecordDeletionError);
    const err = caught as RecordDeletionError;
    expect(err.status).toBe(409);
    expect(err.code).toBe("HAS_FINANCIAL_HISTORY");
    expect(err.counts).toEqual({ debts: 2, payments: 1, reminders: 1 });
    expect(tx.debtor.deleteMany).not.toHaveBeenCalled();
  });

  it("forceDeleteDebtors clears reversals, deletes all tenant-scoped child records, and writes audit log", async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 10 }, { id: 11 }]),
      debtor: {
        findMany: jest.fn().mockResolvedValue([
          { id: 10, external_id: "ext-10", first_name: "Ali", last_name: "Valiyev", total_debt: "150000" },
          { id: 11, external_id: "ext-11", first_name: "Bek", last_name: "Karimov", total_debt: "0" },
        ]),
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      debt: {
        count: jest.fn().mockResolvedValue(3),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 3 }),
      },
      payment: {
        count: jest.fn().mockResolvedValue(2),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      paymentReminder: {
        count: jest.fn().mockResolvedValue(1),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      notification: {
        deleteMany: jest.fn().mockResolvedValue({ count: 4 }),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 500 }),
      },
    };
    jest.mocked(serializableTransaction).mockImplementation(async (fn) => fn(tx as never));

    const result = await forceDeleteDebtors(42, [10, 11], 7);

    expect(result).toEqual({
      externalIds: ["ext-10", "ext-11"],
      deletedCounts: { debtors: 2, debts: 3, payments: 2, reminders: 1 },
    });
    expect(tx.debt.updateMany).toHaveBeenCalledWith({
      where: { debtor_id: { in: [10, 11] }, client_id: 42, reverses_debt_id: { not: null } },
      data: { reverses_debt_id: null },
    });
    expect(tx.debt.deleteMany).toHaveBeenCalledWith({ where: { debtor_id: { in: [10, 11] }, client_id: 42 } });
    expect(tx.payment.updateMany).toHaveBeenCalledWith({
      where: { debtor_id: { in: [10, 11] }, client_id: 42, reverses_payment_id: { not: null } },
      data: { reverses_payment_id: null },
    });
    expect(tx.payment.deleteMany).toHaveBeenCalledWith({ where: { debtor_id: { in: [10, 11] }, client_id: 42 } });
    expect(tx.paymentReminder.deleteMany).toHaveBeenCalledWith({
      where: { debtor_id: { in: [10, 11] }, client_id: 42 },
    });
    expect(tx.notification.deleteMany).toHaveBeenCalledWith({
      where: { debtor_id: { in: [10, 11] }, client_id: 42 },
    });
    expect(tx.debtor.deleteMany).toHaveBeenCalledWith({ where: { id: { in: [10, 11] }, client_id: 42 } });
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          client_id: 42,
          user_id: 7,
          action: "DELETE",
          entity_type: "DEBTOR",
          old_value: expect.objectContaining({
            ids: [10, 11],
            force: true,
            deleted_counts: { debts: 3, payments: 2, reminders: 1 },
          }),
        }),
      }),
    );
  });

  it("forceDeleteDebtors rejects when any debtor belongs to another tenant", async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 10 }]), // second id missing in current shop
      debtor: { deleteMany: jest.fn() },
    };
    jest.mocked(serializableTransaction).mockImplementation(async (fn) => fn(tx as never));

    await expect(forceDeleteDebtors(42, [10, 999], 7)).rejects.toThrow("Records not found in current shop");
    expect(tx.debtor.deleteMany).not.toHaveBeenCalled();
  });

  it("deleteEmptyRecords removes a debtor that only has reminders, together with its reminders", async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 10 }]),
      debt: { count: jest.fn().mockResolvedValue(0) },
      payment: { count: jest.fn().mockResolvedValue(0) },
      paymentReminder: { count: jest.fn().mockResolvedValue(2), deleteMany: jest.fn() },
      notification: { deleteMany: jest.fn() },
      debtor: {
        findMany: jest.fn().mockResolvedValue([{ id: 10, first_name: "Ali", last_name: "Valiyev" }]),
        deleteMany: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    };
    jest.mocked(serializableTransaction).mockImplementation(async (fn) => fn(tx as never));

    await deleteEmptyRecords("debtor", 5, [10], 99);

    const scope = { debtor_id: { in: [10] }, client_id: 5 };
    expect(tx.paymentReminder.deleteMany).toHaveBeenCalledWith({ where: scope });
    expect(tx.notification.deleteMany).toHaveBeenCalledWith({ where: scope });
    expect(tx.debtor.deleteMany).toHaveBeenCalledWith({ where: { id: { in: [10] }, client_id: 5 } });
  });

  it("verifyForceDeleteActor lets an ADMIN with the right password confirm a delete", async () => {
    jest.mocked(takeSensitiveAttempt).mockResolvedValue(true);
    jest.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: 1,
      role: "ADMIN",
      is_active: true,
      password: "hashed",
    } as never);
    jest.mocked(bcrypt.compare).mockResolvedValueOnce(true as never);
    await expect(
      verifyForceDeleteActor({ userId: 1, username: "adm", clientId: 1, role: "ADMIN" }, "correct"),
    ).resolves.toBeUndefined();
  });

  it("verifyForceDeleteActor enforces role, rate limit, active status, and password", async () => {
    await expect(
      verifyForceDeleteActor({ userId: 1, username: "usr", clientId: 1, role: "USER" }, "secret"),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      verifyForceDeleteActor({ userId: 2, username: "sa", clientId: 1, role: "SUPER_ADMIN" }, ""),
    ).rejects.toMatchObject({ status: 400 });

    jest.mocked(takeSensitiveAttempt).mockResolvedValueOnce(false);
    await expect(
      verifyForceDeleteActor({ userId: 2, username: "sa", clientId: 1, role: "SUPER_ADMIN" }, "secret"),
    ).rejects.toMatchObject({ status: 429 });

    jest.mocked(takeSensitiveAttempt).mockResolvedValue(true);
    jest.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: 2,
      role: "SUPER_ADMIN",
      is_active: true,
      password: "hashed",
    } as never);
    jest.mocked(bcrypt.compare).mockResolvedValueOnce(false as never);
    await expect(
      verifyForceDeleteActor({ userId: 2, username: "sa", clientId: 1, role: "SUPER_ADMIN" }, "wrong"),
    ).rejects.toMatchObject({ status: 403 });

    jest.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: 2,
      role: "SUPER_ADMIN",
      is_active: true,
      password: "hashed",
    } as never);
    jest.mocked(bcrypt.compare).mockResolvedValueOnce(true as never);
    await expect(
      verifyForceDeleteActor({ userId: 2, username: "sa", clientId: 1, role: "SUPER_ADMIN" }, "correct"),
    ).resolves.toBeUndefined();
  });
});
