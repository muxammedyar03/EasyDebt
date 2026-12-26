/**
 * "Subscription ends soon" reminders for prepaid and trial subscriptions (a running Stripe subscription
 * renews by itself and is skipped). Each stage goes out once per period: 3 days left, 1 day left, ended.
 */
import { createNotificationInTransaction } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { kickTelegramWorker } from "@/lib/telegram/outbox";

import { planName } from "./requests";

const DAY_MS = 24 * 60 * 60 * 1000;

export type ReminderStage = "3d" | "1d" | "ended";

/** Which reminder is due for a period that ends at `endsAt` (null when none yet or it's long over). */
export function reminderStage(endsAt: Date, now: Date = new Date()): ReminderStage | null {
  const left = endsAt.getTime() - now.getTime();
  if (left <= 0) return left > -7 * DAY_MS ? "ended" : null;
  if (left <= DAY_MS) return "1d";
  if (left <= 3 * DAY_MS) return "3d";
  return null;
}

const formatDate = (date: Date) =>
  date.toLocaleDateString("uz-UZ", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Tashkent" });

export async function sendSubscriptionReminders(now: Date = new Date()): Promise<number> {
  const rows = await prisma.subscription.findMany({
    where: {
      status: { in: ["TRIAL", "ACTIVE"] },
      // A running recurring (Stripe) subscription renews itself.
      NOT: { AND: [{ provider: { not: null } }, { provider_subscription_id: { not: null } }] },
      OR: [
        {
          status: "TRIAL",
          trial_ends_at: { gte: new Date(now.getTime() - 7 * DAY_MS), lte: new Date(now.getTime() + 3 * DAY_MS) },
        },
        {
          status: "ACTIVE",
          current_period_end: { gte: new Date(now.getTime() - 7 * DAY_MS), lte: new Date(now.getTime() + 3 * DAY_MS) },
        },
      ],
    },
  });
  let sent = 0;
  for (const row of rows) {
    const endsAt = row.status === "TRIAL" ? row.trial_ends_at : row.current_period_end;
    if (!endsAt) continue;
    const stage = reminderStage(endsAt, now);
    if (!stage) continue;
    const key = `${endsAt.toISOString()}:${stage}`;
    if (row.last_reminder_key === key) continue;

    const trial = row.status === "TRIAL";
    const daysLeft = Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / DAY_MS));
    const title =
      stage === "ended"
        ? trial
          ? "Bepul sinov muddati tugadi"
          : "Obuna muddati tugadi"
        : trial
          ? `Bepul sinov tugashiga ${daysLeft} kun qoldi`
          : `Keyingi to'lovga ${daysLeft} kun qoldi`;
    const message =
      stage === "ended"
        ? "Magazin hozir faqat ko'rish rejimida, ma'lumotlaringiz saqlangan. Davom ettirish uchun ilovada «Obuna va to'lov» bo'limidan ariza yuboring."
        : `${trial ? "Sinov" : `${planName(row.plan)} tarifi`} ${formatDate(endsAt)} da tugaydi. Uzaytirish uchun ilovada «Obuna va to'lov» bo'limidan ariza yuboring.`;

    const claimed = await prisma.$transaction(async (tx) => {
      // Claim the stage first so two workers never send the same reminder.
      const updated = await tx.subscription.updateMany({
        where: { id: row.id, OR: [{ last_reminder_key: null }, { last_reminder_key: { not: key } }] },
        data: { last_reminder_key: key },
      });
      if (updated.count === 0) return false;
      await createNotificationInTransaction(tx, { clientId: row.client_id, type: "SUBSCRIPTION", title, message });
      return true;
    });
    if (claimed) sent++;
  }
  if (sent > 0) kickTelegramWorker();
  return sent;
}
