/** @jest-environment node */
import { prisma } from "@/lib/prisma";

import { getEffectivePermissionKeys, hasPermission } from "../permission-access";

jest.mock("@/lib/prisma", () => ({
  prisma: {
    platformPermission: { findUnique: jest.fn(), findMany: jest.fn() },
    clientPermission: { findUnique: jest.fn(), findMany: jest.fn() },
    userPermission: { findUnique: jest.fn(), findMany: jest.fn() },
    subscription: { findUnique: jest.fn() },
    client: { findUnique: jest.fn() },
    billingPlan: { findMany: jest.fn() },
  },
}));

const db = prisma as unknown as {
  platformPermission: { findUnique: jest.Mock; findMany: jest.Mock };
  clientPermission: { findUnique: jest.Mock; findMany: jest.Mock };
  userPermission: { findUnique: jest.Mock; findMany: jest.Mock };
  subscription: { findUnique: jest.Mock };
  client: { findUnique: jest.Mock };
  billingPlan: { findMany: jest.Mock };
};

const admin = { userId: 1, username: "owner", role: "ADMIN", clientId: 7 };
const expired = { plan: "start", status: "EXPIRED", trial_ends_at: null, current_period_end: null };

beforeEach(() => {
  jest.resetAllMocks();
  for (const table of [db.platformPermission, db.clientPermission, db.userPermission]) {
    table.findUnique.mockResolvedValue(null);
    table.findMany.mockResolvedValue([]);
  }
  // A main shop (no parent) with the default plans.
  db.client.findUnique.mockResolvedValue({ parent_client_id: null });
  db.billingPlan.findMany.mockResolvedValue([]);
});

describe("read-only shop after the subscription runs out", () => {
  it("makes a branch follow its main shop's subscription", async () => {
    db.client.findUnique.mockResolvedValue({ parent_client_id: 3 });
    db.subscription.findUnique.mockImplementation(({ where }) =>
      Promise.resolve(where.client_id === 3 ? expired : null),
    );
    await expect(hasPermission(admin, "payments.create")).resolves.toBe(false);
    expect(db.subscription.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { client_id: 3 } }));
  });

  it("refuses changes but keeps reading", async () => {
    db.subscription.findUnique.mockResolvedValue(expired);
    await expect(hasPermission(admin, "payments.create")).resolves.toBe(false);
    await expect(hasPermission(admin, "debtors.view")).resolves.toBe(true);
    await expect(hasPermission(admin, "debtors.export")).resolves.toBe(true);
    await expect(hasPermission(admin, "billing.manage")).resolves.toBe(true);
  });

  it("never blocks the super admin", async () => {
    db.subscription.findUnique.mockResolvedValue(expired);
    await expect(hasPermission({ ...admin, role: "SUPER_ADMIN" }, "payments.create")).resolves.toBe(true);
  });

  it("leaves shops without a subscription row as they were", async () => {
    db.subscription.findUnique.mockResolvedValue(null);
    await expect(hasPermission(admin, "payments.create")).resolves.toBe(true);
  });

  it("hides write actions from the UI permission list", async () => {
    db.subscription.findUnique.mockResolvedValue(expired);
    const keys = await getEffectivePermissionKeys(admin);
    expect(keys).toContain("debtors.view");
    expect(keys).not.toContain("debts.create");
  });

  it("keeps billing away from plain staff by default", async () => {
    db.subscription.findUnique.mockResolvedValue(null);
    await expect(hasPermission({ ...admin, role: "USER" }, "billing.view")).resolves.toBe(false);
  });
});
