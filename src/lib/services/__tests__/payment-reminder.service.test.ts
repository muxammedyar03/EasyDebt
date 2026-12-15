import { paymentReminderRepository } from "@/entities/payment-reminder/api";
import { PaymentReminderService } from "../payment-reminder.service";
import type { PaymentReminderStatus } from "@/types/domain/payment-reminder.domain";

jest.mock("@/entities/payment-reminder/api", () => ({
  paymentReminderRepository: { findFirst: jest.fn() },
}));
jest.mock("@/lib/audit", () => ({ createRequiredAuditLog: jest.fn() }));
jest.mock("@/lib/security/serializable", () => ({ serializableTransaction: jest.fn() }));

const findFirst = paymentReminderRepository.findFirst as jest.Mock;
const service = new PaymentReminderService();

type ReminderRow = {
  id: number;
  client_id: number;
  debtor_id: number;
  created_by: number;
  reminder_at: Date;
  note: string | null;
  status: PaymentReminderStatus;
  notified_at: Date | null;
  created_at: Date;
  updated_at: Date;
  debtor: null;
  creator: null;
};

function reminderRow(id: number, clientId: number, status: PaymentReminderStatus, reminderAt: Date): ReminderRow {
  return {
    id,
    client_id: clientId,
    debtor_id: 22,
    created_by: 7,
    reminder_at: reminderAt,
    note: null,
    status,
    notified_at: status === "NOTIFIED" ? reminderAt : null,
    created_at: reminderAt,
    updated_at: reminderAt,
    debtor: null,
    creator: null,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

test.each(["PENDING", "NOTIFIED"] as const)(
  "finds a %s reminder after terminal history rows without crossing tenant boundaries",
  async (activeStatus) => {
    const oldTerminalRows = Array.from({ length: 12 }, (_, index) =>
      reminderRow(index + 1, 10, "COMPLETED", new Date(Date.UTC(2025, 0, index + 1))),
    );
    const activeRow = reminderRow(100, 10, activeStatus, new Date("2026-01-01T00:00:00Z"));
    const otherTenantActiveRow = reminderRow(101, 11, "PENDING", new Date("2024-01-01T00:00:00Z"));
    const rows = [...oldTerminalRows, activeRow, otherTenantActiveRow];

    const tenantHistoryPage = rows
      .filter((row) => row.client_id === 10 && row.debtor_id === 22)
      .sort((left, right) => left.reminder_at.getTime() - right.reminder_at.getTime())
      .slice(0, 10);
    expect(tenantHistoryPage).toHaveLength(10);
    expect(tenantHistoryPage.every((row) => row.status === "COMPLETED")).toBe(true);

    findFirst.mockImplementation(
      async (where: { client_id: number; debtor_id: number; status: { in: PaymentReminderStatus[] } }) =>
        rows
          .filter(
            (row) =>
              row.client_id === where.client_id &&
              row.debtor_id === where.debtor_id &&
              where.status.in.includes(row.status),
          )
          .sort((left, right) => left.reminder_at.getTime() - right.reminder_at.getTime())[0] ?? null,
    );

    const result = await service.getActiveReminderForDebtor(10, 22);

    expect(result).toMatchObject({ id: activeRow.id, clientId: 10, debtorId: 22, status: activeStatus });
    expect(findFirst).toHaveBeenCalledWith(
      { client_id: 10, debtor_id: 22, status: { in: ["PENDING", "NOTIFIED"] } },
      { orderBy: { reminder_at: "asc" } },
    );
  },
);
