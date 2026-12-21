import { NextRequest } from "next/server";
import { POST } from "../route";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/security/permission-access";
import { prisma } from "@/lib/prisma";
import { refreshDebtorStatus } from "@/lib/security/refresh-debtor-status";
import { fitsPlanLimit } from "@/lib/billing/subscription";

jest.mock("@/lib/auth", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/security/permission-access", () => ({ hasPermission: jest.fn() }));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/lib/security/refresh-debtor-status", () => ({ refreshDebtorStatus: jest.fn() }));
jest.mock("@/lib/billing/subscription", () => ({ fitsPlanLimit: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: jest.fn(),
  },
}));

describe("POST /api/debtors", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(hasPermission).mockResolvedValue(true);
    jest.mocked(fitsPlanLimit).mockResolvedValue(true);
  });

  it("refuses new debtors over the plan's limit", async () => {
    jest.mocked(getSession).mockResolvedValue({ userId: 5, username: "admin", role: "ADMIN", clientId: 42 });
    jest.mocked(fitsPlanLimit).mockResolvedValue(false);
    const req = new NextRequest("http://localhost/api/debtors", {
      method: "POST",
      body: JSON.stringify({
        debtors: [
          { first_name: "Ali", last_name: "Valiyev" },
          { first_name: "Vali", last_name: "Aliyev" },
        ],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(402);
    expect(fitsPlanLimit).toHaveBeenCalledWith(42, "debtors", 2);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("returns 401 when unauthenticated", async () => {
    jest.mocked(getSession).mockResolvedValue(null);
    const req = new NextRequest("http://localhost/api/debtors", {
      method: "POST",
      body: JSON.stringify({ first_name: "Ali", last_name: "Valiyev" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("creates a single debtor with tenant client_id", async () => {
    jest.mocked(getSession).mockResolvedValue({ userId: 5, username: "admin", role: "ADMIN", clientId: 42 });

    const debtorCreate = jest.fn().mockResolvedValue({ id: 10, first_name: "Ali", last_name: "Valiyev" });
    const debtCreate = jest.fn().mockResolvedValue({ id: 99 });
    const auditLogCreate = jest.fn().mockResolvedValue({ id: 100 });

    jest.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      return fn({
        debtor: { create: debtorCreate },
        debt: { create: debtCreate },
        auditLog: { create: auditLogCreate },
      } as never);
    });

    const req = new NextRequest("http://localhost/api/debtors", {
      method: "POST",
      body: JSON.stringify({
        first_name: "Ali",
        last_name: "Valiyev",
        debt_amount: 150000,
        debt_description: "Mahsulot",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.id).toBe(10);
    expect(debtorCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ client_id: 42, created_by: 5, first_name: "Ali", last_name: "Valiyev" }),
      }),
    );
    expect(debtCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ client_id: 42, debtor_id: 10, amount: 150000 }),
      }),
    );
  });

  it("creates multiple debtors atomically in one transaction with tenant client_id", async () => {
    jest.mocked(getSession).mockResolvedValue({ userId: 7, username: "admin", role: "ADMIN", clientId: 99 });

    let nextId = 1;
    const debtorCreate = jest.fn().mockImplementation(async ({ data }) => ({
      id: nextId++,
      first_name: data.first_name,
      last_name: data.last_name,
    }));
    const debtCreate = jest.fn().mockResolvedValue({ id: 50 });
    const auditLogCreate = jest.fn().mockResolvedValue({ id: 60 });

    jest.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      return fn({
        debtor: { create: debtorCreate },
        debt: { create: debtCreate },
        auditLog: { create: auditLogCreate },
      } as never);
    });

    const req = new NextRequest("http://localhost/api/debtors", {
      method: "POST",
      body: JSON.stringify({
        debtors: [
          { first_name: "Ali", last_name: "Valiyev", debt_amount: 100000 },
          { first_name: "Bek", last_name: "Karimov", phone_number: "+998 90 123 45 67", debt_amount: null },
        ],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.count).toBe(2);
    expect(json.debtors).toHaveLength(2);
    expect(debtorCreate).toHaveBeenCalledTimes(2);
    expect(debtCreate).toHaveBeenCalledTimes(1);
    expect(auditLogCreate).toHaveBeenCalledTimes(2);
    expect(debtorCreate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({ client_id: 99, created_by: 7, first_name: "Bek", last_name: "Karimov" }),
      }),
    );
  });

  it("returns 400 when batch debtors array is empty", async () => {
    jest.mocked(getSession).mockResolvedValue({ userId: 7, username: "admin", role: "ADMIN", clientId: 99 });
    const req = new NextRequest("http://localhost/api/debtors", {
      method: "POST",
      body: JSON.stringify({ debtors: [] }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("creates itemized debts for a debtor and sums total_debt in the same tenant", async () => {
    jest.mocked(getSession).mockResolvedValue({ userId: 5, username: "admin", role: "ADMIN", clientId: 77 });

    const debtorCreate = jest.fn().mockResolvedValue({ id: 15, first_name: "Ali", last_name: "Valiyev" });
    const debtCreate = jest.fn().mockResolvedValue({ id: 201 });
    const auditLogCreate = jest.fn().mockResolvedValue({ id: 301 });

    jest.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      return fn({
        debtor: { create: debtorCreate },
        debt: { create: debtCreate },
        auditLog: { create: auditLogCreate },
      } as never);
    });

    const req = new NextRequest("http://localhost/api/debtors", {
      method: "POST",
      body: JSON.stringify({
        first_name: "Ali",
        last_name: "Valiyev",
        debts: [
          { description: "armatura", amount: 100000 },
          { description: "kraska temir uchun", amount: 50000 },
          { description: "balgarka uchun keramik tosh 2-ta", amount: 80000 },
        ],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(debtorCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          client_id: 77,
          created_by: 5,
          total_debt: 230000,
        }),
      }),
    );
    expect(debtCreate).toHaveBeenCalledTimes(3);
    expect(debtCreate).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({
          client_id: 77,
          debtor_id: 15,
          amount: 100000,
          description: "armatura",
        }),
      }),
    );
    expect(debtCreate).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        data: expect.objectContaining({
          client_id: 77,
          debtor_id: 15,
          amount: 80000,
          description: "balgarka uchun keramik tosh 2-ta",
        }),
      }),
    );
    expect(refreshDebtorStatus).toHaveBeenCalledWith(expect.anything(), 77, 15);
  });

  it("creates batch debtors with itemized debts atomically", async () => {
    jest.mocked(getSession).mockResolvedValue({ userId: 8, username: "admin", role: "ADMIN", clientId: 12 });

    let nextId = 1;
    const debtorCreate = jest.fn().mockImplementation(async ({ data }) => ({
      id: nextId++,
      first_name: data.first_name,
      last_name: data.last_name,
    }));
    const debtCreate = jest.fn().mockResolvedValue({ id: 500 });
    const auditLogCreate = jest.fn().mockResolvedValue({ id: 600 });

    jest.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      return fn({
        debtor: { create: debtorCreate },
        debt: { create: debtCreate },
        auditLog: { create: auditLogCreate },
      } as never);
    });

    const req = new NextRequest("http://localhost/api/debtors", {
      method: "POST",
      body: JSON.stringify({
        debtors: [
          {
            first_name: "Ali",
            last_name: "Valiyev",
            debts: [
              { description: "armatura", amount: 100000 },
              { description: "kraska", amount: 50000 },
            ],
          },
          {
            first_name: "Bek",
            last_name: "Karimov",
            debts: [{ description: "sement", amount: 75000 }],
          },
        ],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.count).toBe(2);
    expect(debtorCreate).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ data: expect.objectContaining({ client_id: 12, total_debt: 150000 }) }),
    );
    expect(debtorCreate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ data: expect.objectContaining({ client_id: 12, total_debt: 75000 }) }),
    );
    expect(debtCreate).toHaveBeenCalledTimes(3);
  });
});
