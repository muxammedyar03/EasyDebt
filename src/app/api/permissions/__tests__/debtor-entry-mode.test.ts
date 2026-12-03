import { NextRequest } from "next/server";
import { GET, PATCH } from "../route";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/security/permission-access";
import { prisma } from "@/lib/prisma";

jest.mock("@/lib/auth", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/security/permission-access", () => ({ hasPermission: jest.fn() }));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    client: { findMany: jest.fn() },
    user: { findMany: jest.fn() },
    platformPermission: { findMany: jest.fn() },
    clientPermission: { findMany: jest.fn() },
    userPermission: { findMany: jest.fn() },
    settings: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  },
}));

describe("Permissions API debtorEntryMode", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getSession as jest.Mock).mockResolvedValue({ userId: 1, role: "SUPER_ADMIN", clientId: 1 });
    (hasPermission as jest.Mock).mockResolvedValue(true);
  });

  it("returns debtorEntryMode for the requested shop in GET", async () => {
    (prisma.client.findMany as jest.Mock).mockResolvedValue([
      { id: 1, name: "Shop 1", slug: "shop-1", is_active: true },
      { id: 2, name: "Shop 2", slug: "shop-2", is_active: true },
    ]);
    (prisma.user.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.platformPermission.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.clientPermission.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.userPermission.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.settings.findUnique as jest.Mock).mockResolvedValue({ value: "itemized" });

    const response = await GET(new NextRequest("http://localhost/api/permissions?clientId=2"));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.selectedClientId).toBe(2);
    expect(json.debtorEntryMode).toBe("itemized");
    expect(prisma.settings.findUnique).toHaveBeenCalledWith({
      where: { client_id_key: { client_id: 2, key: "debtor_entry_mode" } },
    });
  });

  it("updates debtorEntryMode for a client scope and records an audit log", async () => {
    const tx = {
      $executeRaw: jest.fn(),
      client: { findUnique: jest.fn().mockResolvedValue({ is_active: true }) },
      settings: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({ id: 55, key: "debtor_entry_mode", value: "itemized", client_id: 2 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    (prisma.$transaction as jest.Mock).mockImplementation((callback) => callback(tx));

    const response = await PATCH(
      new NextRequest("http://localhost/api/permissions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope: "client", clientId: 2, debtorEntryMode: "itemized" }),
      }),
    );

    expect(response.status).toBe(200);
    expect(tx.settings.upsert).toHaveBeenCalledWith({
      where: { client_id_key: { client_id: 2, key: "debtor_entry_mode" } },
      update: { value: "itemized" },
      create: { client_id: 2, key: "debtor_entry_mode", value: "itemized" },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          client_id: 2,
          user_id: 1,
          entity_type: "SETTINGS",
          new_value: { key: "debtor_entry_mode", value: "itemized" },
        }),
      }),
    );
  });

  it("rejects debtorEntryMode outside client scope", async () => {
    const response = await PATCH(
      new NextRequest("http://localhost/api/permissions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope: "platform", debtorEntryMode: "itemized" }),
      }),
    );
    expect(response.status).toBe(403);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
