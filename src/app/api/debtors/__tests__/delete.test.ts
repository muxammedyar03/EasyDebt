import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { DELETE as deleteSingle } from "../[id]/route";
import { POST as bulkDelete } from "../bulk-delete/route";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/security/permission-access";
import { debtorService } from "@/lib/services/debtor.service";
import {
  deleteEmptyRecords,
  forceDeleteDebtors,
  RecordDeletionError,
  verifyForceDeleteActor,
} from "@/lib/security/delete-records";

jest.mock("@/lib/auth", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/security/permission-access", () => ({ hasPermission: jest.fn() }));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/lib/services/debtor.service", () => ({
  debtorService: { findById: jest.fn() },
}));
jest.mock("@/lib/security/delete-records", () => {
  const actual = jest.requireActual("@/lib/security/delete-records");
  return {
    ...actual,
    deleteEmptyRecords: jest.fn(),
    forceDeleteDebtors: jest.fn(),
    verifyForceDeleteActor: jest.fn(),
  };
});

describe("Debtor delete & force-delete API routes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(hasPermission).mockResolvedValue(true);
  });

  it("DELETE /api/debtors/[id] returns 409 with code and counts when debtor has financial history", async () => {
    jest.mocked(getSession).mockResolvedValue({ userId: 1, username: "sa", role: "SUPER_ADMIN", clientId: 10 });
    jest.mocked(debtorService.findById).mockResolvedValue({ id: 5, externalId: "ext-5" } as never);
    jest.mocked(deleteEmptyRecords).mockRejectedValue(
      new RecordDeletionError("Records with financial history or reminders cannot be deleted", {
        code: "HAS_FINANCIAL_HISTORY",
        counts: { debts: 2, payments: 1, reminders: 0 },
      }),
    );

    const req = new NextRequest("http://localhost/api/debtors/5", { method: "DELETE" });
    const res = await deleteSingle(req, { params: Promise.resolve({ id: "5" }) });

    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json).toEqual({
      error: "Records with financial history or reminders cannot be deleted",
      code: "HAS_FINANCIAL_HISTORY",
      counts: { debts: 2, payments: 1, reminders: 0 },
    });
    expect(forceDeleteDebtors).not.toHaveBeenCalled();
  });

  it("DELETE /api/debtors/[id] rejects force delete for a user without delete rights", async () => {
    jest.mocked(getSession).mockResolvedValue({ userId: 2, username: "admin", role: "ADMIN", clientId: 10 });
    jest
      .mocked(verifyForceDeleteActor)
      .mockRejectedValue(
        new RecordDeletionError("You are not allowed to delete records with history", { status: 403 }),
      );

    const req = new NextRequest("http://localhost/api/debtors/5", {
      method: "DELETE",
      body: JSON.stringify({ force: true, password: "pw" }),
    });
    const res = await deleteSingle(req, { params: Promise.resolve({ id: "5" }) });

    expect(res.status).toBe(403);
    expect(forceDeleteDebtors).not.toHaveBeenCalled();
  });

  it("DELETE /api/debtors/[id] performs tenant-scoped force delete for verified SUPER_ADMIN", async () => {
    jest.mocked(getSession).mockResolvedValue({ userId: 1, username: "sa", role: "SUPER_ADMIN", clientId: 10 });
    jest.mocked(verifyForceDeleteActor).mockResolvedValue();
    jest.mocked(debtorService.findById).mockResolvedValue({ id: 5, externalId: "ext-5" } as never);
    jest.mocked(forceDeleteDebtors).mockResolvedValue({
      externalIds: ["ext-5"],
      deletedCounts: { debtors: 1, debts: 2, payments: 0, reminders: 1 },
    });

    const req = new NextRequest("http://localhost/api/debtors/5", {
      method: "DELETE",
      body: JSON.stringify({ force: true, password: "correct-password" }),
    });
    const res = await deleteSingle(req, { params: Promise.resolve({ id: "5" }) });

    expect(res.status).toBe(200);
    expect(verifyForceDeleteActor).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 1, role: "SUPER_ADMIN", clientId: 10 }),
      "correct-password",
    );
    expect(debtorService.findById).toHaveBeenCalledWith(10, 5, false);
    expect(forceDeleteDebtors).toHaveBeenCalledWith(10, [5], 1);
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/default/debitor/ext-5");
  });

  it("DELETE /api/debtors/[id] returns 404 for debtor in another tenant", async () => {
    jest.mocked(getSession).mockResolvedValue({ userId: 1, username: "sa", clientId: 10, role: "SUPER_ADMIN" });
    jest.mocked(verifyForceDeleteActor).mockResolvedValue();
    jest.mocked(debtorService.findById).mockResolvedValue(null);

    const req = new NextRequest("http://localhost/api/debtors/99", {
      method: "DELETE",
      body: JSON.stringify({ force: true, password: "pw" }),
    });
    const res = await deleteSingle(req, { params: Promise.resolve({ id: "99" }) });

    expect(res.status).toBe(404);
    expect(forceDeleteDebtors).not.toHaveBeenCalled();
  });

  it("POST /api/debtors/bulk-delete performs tenant-scoped force delete for verified SUPER_ADMIN", async () => {
    jest.mocked(getSession).mockResolvedValue({ userId: 1, username: "sa", role: "SUPER_ADMIN", clientId: 25 });
    jest.mocked(verifyForceDeleteActor).mockResolvedValue();
    jest.mocked(forceDeleteDebtors).mockResolvedValue({
      externalIds: ["ext-1", "ext-2"],
      deletedCounts: { debtors: 2, debts: 4, payments: 1, reminders: 0 },
    });

    const req = new NextRequest("http://localhost/api/debtors/bulk-delete", {
      method: "POST",
      body: JSON.stringify({ ids: [1, 2], force: true, password: "pw" }),
    });
    const res = await bulkDelete(req);

    expect(res.status).toBe(200);
    expect(forceDeleteDebtors).toHaveBeenCalledWith(25, [1, 2], 1);
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/default/debitor/ext-1");
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/default/debitor/ext-2");
  });
});
