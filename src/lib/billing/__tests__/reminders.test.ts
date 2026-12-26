jest.mock("@/lib/prisma", () => ({ prisma: {} }));
jest.mock("@/lib/notifications", () => ({}));
jest.mock("@/lib/telegram/outbox", () => ({ kickTelegramWorker: jest.fn() }));

import { reminderStage } from "../reminders";

const NOW = new Date("2026-12-26T12:00:00.000Z");
const inHours = (h: number) => new Date(NOW.getTime() + h * 60 * 60 * 1000);

describe("reminderStage", () => {
  it("is quiet until three days before the end", () => {
    expect(reminderStage(inHours(24 * 3 + 1), NOW)).toBeNull();
    expect(reminderStage(inHours(24 * 3), NOW)).toBe("3d");
    expect(reminderStage(inHours(25), NOW)).toBe("3d");
  });

  it("sends the last-day and ended notices, and stops after a week", () => {
    expect(reminderStage(inHours(24), NOW)).toBe("1d");
    expect(reminderStage(inHours(1), NOW)).toBe("1d");
    expect(reminderStage(inHours(-1), NOW)).toBe("ended");
    expect(reminderStage(inHours(-24 * 8), NOW)).toBeNull();
  });
});
