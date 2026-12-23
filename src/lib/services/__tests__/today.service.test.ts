import { getTodayItems } from "../today.service";
import { prisma } from "@/lib/prisma";

jest.mock("@/entities/settings/api", () => ({
  settingsRepository: {
    getTimeZone: jest.fn().mockResolvedValue("Asia/Tashkent"),
    getOverdueDays: jest.fn().mockResolvedValue(45),
    getDebtLimit: jest.fn().mockResolvedValue(1_000_000),
  },
}));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    paymentReminder: { findMany: jest.fn() },
    debt: { findMany: jest.fn() },
    debtor: { findMany: jest.fn() },
    $queryRaw: jest.fn(),
  },
}));

const debtor = (id: number, total: number) => ({
  id,
  external_id: `ext-${id}`,
  first_name: `Ism${id}`,
  last_name: "Familiya",
  phone_number: null,
  total_debt: { toNumber: () => total },
});

beforeEach(() => jest.clearAllMocks());

it("merges reasons per debtor, puts reminders first and stays inside the shop", async () => {
  jest
    .mocked(prisma.paymentReminder.findMany)
    .mockResolvedValue([{ debtor_id: 2, reminder_at: new Date("2026-12-21T05:00:00Z"), note: "kechqurun" }] as never);
  jest.mocked(prisma.debt.findMany).mockResolvedValue([{ debtor_id: 1 }] as never);
  jest
    .mocked(prisma.debtor.findMany)
    .mockResolvedValueOnce([{ id: 1 }] as never) // crossing the overdue line today
    .mockResolvedValueOnce([debtor(1, 500_000), debtor(2, 100_000)] as never);
  jest.mocked(prisma.$queryRaw).mockResolvedValue([{ id: 2 }] as never);

  const { items, total } = await getTodayItems(7);

  expect(total).toBe(2);
  expect(items[0]).toMatchObject({ debtorId: 2, reasons: ["reminder", "nearLimit"], reminderNote: "kechqurun" });
  expect(items[1]).toMatchObject({ debtorId: 1, reasons: ["dueToday", "overdueToday"] });
  for (const call of [
    jest.mocked(prisma.paymentReminder.findMany).mock.calls[0][0],
    jest.mocked(prisma.debt.findMany).mock.calls[0][0],
    ...jest.mocked(prisma.debtor.findMany).mock.calls.map((c) => c[0]),
  ])
    expect(call?.where).toMatchObject({ client_id: 7 });
});

it("returns nothing without querying debtors when nothing is due", async () => {
  jest.mocked(prisma.paymentReminder.findMany).mockResolvedValue([] as never);
  jest.mocked(prisma.debt.findMany).mockResolvedValue([] as never);
  jest.mocked(prisma.debtor.findMany).mockResolvedValueOnce([] as never);
  jest.mocked(prisma.$queryRaw).mockResolvedValue([] as never);
  expect(await getTodayItems(7)).toEqual({ items: [], total: 0 });
  expect(prisma.debtor.findMany).toHaveBeenCalledTimes(1);
});
