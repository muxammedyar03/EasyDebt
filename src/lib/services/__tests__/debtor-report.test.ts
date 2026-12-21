import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { companyDay } from "@/lib/company-report-date";
import { DebtorReportService } from "../debtor-report.service";

jest.mock("@/lib/prisma", () => ({
  prisma: {
    debt: { aggregate: jest.fn() },
    payment: { aggregate: jest.fn() },
    debtorDailySnapshot: { findUnique: jest.fn(), upsert: jest.fn() },
    $executeRawUnsafe: jest.fn(),
  },
}));

const p = prisma as unknown as {
  debt: { aggregate: jest.Mock };
  payment: { aggregate: jest.Mock };
  debtorDailySnapshot: { findUnique: jest.Mock; upsert: jest.Mock };
  $executeRawUnsafe: jest.Mock;
};
const sum = (n: number, count = 0) => ({ _sum: { amount: new Prisma.Decimal(n) }, _count: count });
const iso = (offset: number) => new Date(companyDay().getTime() + offset * 86_400_000).toISOString().slice(0, 10);

beforeEach(() => jest.resetAllMocks());

describe("outstandingOn", () => {
  it("uses the snapshot recorded for a past day", async () => {
    p.debtorDailySnapshot.findUnique.mockResolvedValue({ total_outstanding_debt: new Prisma.Decimal(500) });
    expect(await new DebtorReportService().outstandingOn(7, iso(-7))).toBe(500);
    expect(p.debtorDailySnapshot.findUnique.mock.calls[0][0].where.client_id_date.client_id).toBe(7);
    expect(p.debt.aggregate).not.toHaveBeenCalled();
  });

  it("falls back to the exact ledger when no snapshot exists", async () => {
    p.debtorDailySnapshot.findUnique.mockResolvedValue(null);
    p.debt.aggregate.mockResolvedValue(sum(1000));
    p.payment.aggregate.mockResolvedValue(sum(250));
    expect(await new DebtorReportService().outstandingOn(7, iso(-7))).toBe(750);
  });

  it("never trusts a snapshot for today", async () => {
    p.debt.aggregate.mockResolvedValue(sum(900));
    p.payment.aggregate.mockResolvedValue(sum(100));
    expect(await new DebtorReportService().outstandingOn(7, iso(0))).toBe(800);
    expect(p.debtorDailySnapshot.findUnique).not.toHaveBeenCalled();
  });
});

describe("refreshSnapshots", () => {
  it("backfills past days for the shop and writes today", async () => {
    p.debt.aggregate.mockResolvedValue(sum(300, 2));
    p.payment.aggregate.mockResolvedValue(sum(100, 1));
    await new DebtorReportService().refreshSnapshots(9);
    expect(p.$executeRawUnsafe.mock.calls[0].slice(1)).toEqual([9, iso(0), "Asia/Tashkent"]);
    const upsert = p.debtorDailySnapshot.upsert.mock.calls[0][0];
    expect(upsert.where.client_id_date.client_id).toBe(9);
    expect(upsert.create.total_outstanding_debt.toNumber()).toBe(200);
    expect(upsert.create.debts_count).toBe(2);
  });
});
