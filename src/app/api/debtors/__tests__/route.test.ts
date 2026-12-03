import { NextRequest } from "next/server";
import { POST } from "../route";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/security/permission-access";
import { prisma } from "@/lib/prisma";

jest.mock("@/lib/auth", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/security/permission-access", () => ({ hasPermission: jest.fn() }));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: jest.fn(),
  },
}));

describe("POST /api/debtors", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(hasPermission).mockResolvedValue(true);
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
});
