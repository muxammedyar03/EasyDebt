/**
 * Subscription requests (manual provider): an owner asks for a plan, the super admin approves it after
 * taking the payment, and the owner gets an invoice-style notice. Notices go out as in-app notifications,
 * which also reach Telegram for users who linked it.
 */
import { createNotification, createNotificationInTransaction } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { OWNER_PHONE_SETTING_KEY } from "@/lib/clients/registration";
import { formatMoney, parseCurrency } from "@/lib/shop-locale";
import { kickTelegramWorker } from "@/lib/telegram/outbox";

import { applyPaidInvoice } from "./subscription";

const PLAN_NAMES: Record<string, string> = { start: "Start", business: "Biznes", pro: "Pro" };
export const planName = (id: string) => PLAN_NAMES[id] ?? id;
export const invoiceNumber = (externalId: string) => externalId.slice(0, 8).toUpperCase();

const formatDate = (date: Date) =>
  date.toLocaleDateString("uz-UZ", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Tashkent" });

/** Tells every super admin about a new request. */
export async function notifySubscriptionRequested(externalId: string) {
  const invoice = await prisma.billingInvoice.findUnique({
    where: { external_id: externalId },
    include: { client: { select: { name: true } } },
  });
  if (!invoice) return;
  const [owner, phone, admins] = await Promise.all([
    invoice.created_by
      ? prisma.user.findUnique({ where: { id: invoice.created_by }, select: { first_name: true, username: true } })
      : null,
    prisma.settings.findUnique({
      where: { client_id_key: { client_id: invoice.client_id, key: OWNER_PHONE_SETTING_KEY } },
      select: { value: true },
    }),
    prisma.user.findMany({ where: { role: "SUPER_ADMIN", is_active: true }, select: { id: true, client_id: true } }),
  ]);
  const message = [
    `${invoice.client.name}: ${planName(invoice.plan)}, ${invoice.months} oy, ${formatMoney(Number(invoice.amount), parseCurrency(invoice.currency))}.`,
    `Egasi: ${owner?.first_name || owner?.username || "-"}${phone?.value ? `, ${phone.value}` : ""}.`,
    "Tasdiqlash: Obuna arizalari bo'limi.",
  ].join("\n");
  for (const admin of admins) {
    await createNotification({
      userId: admin.id,
      clientId: admin.client_id,
      type: "SUBSCRIPTION",
      title: "Yangi obuna arizasi",
      message,
    });
  }
  kickTelegramWorker();
}

export class RequestError extends Error {
  constructor(
    readonly code: "notFound" | "notPending",
    readonly status: number,
  ) {
    super(code);
  }
}

async function pendingManualInvoice(externalId: string) {
  const invoice = await prisma.billingInvoice.findUnique({ where: { external_id: externalId } });
  if (!invoice || invoice.provider !== "manual") throw new RequestError("notFound", 404);
  if (invoice.status !== "PENDING") throw new RequestError("notPending", 409);
  return invoice;
}

/** Super admin approves: the plan is activated (or extended) and the owner gets the invoice notice. */
export async function approveSubscriptionRequest(externalId: string, reviewerId: number, note: string | null) {
  const invoice = await pendingManualInvoice(externalId);
  await applyPaidInvoice(invoice.id, `manual-${invoice.external_id}`);
  await prisma.billingInvoice.update({
    where: { id: invoice.id },
    data: { review_note: note, reviewed_by: reviewerId, reviewed_at: new Date() },
  });
  const subscription = await prisma.subscription.findUnique({ where: { id: invoice.subscription_id } });
  const until = subscription?.current_period_end;
  await prisma.$transaction((tx) =>
    createNotificationInTransaction(tx, {
      clientId: invoice.client_id,
      type: "SUBSCRIPTION",
      title: `🧾 Hisob-faktura № ${invoiceNumber(invoice.external_id)}`,
      message: [
        `Tarif: ${planName(invoice.plan)}, ${invoice.months} oy`,
        `Summa: ${formatMoney(Number(invoice.amount), parseCurrency(invoice.currency))}, to'landi`,
        until ? `Obuna ${formatDate(until)} gacha faol.` : "Obuna faollashtirildi.",
        ...(note ? [`Izoh: ${note}`] : []),
      ].join("\n"),
    }),
  );
  kickTelegramWorker();
}

/** Super admin turns a request down; the owner is told why. */
export async function rejectSubscriptionRequest(externalId: string, reviewerId: number, note: string | null) {
  const invoice = await pendingManualInvoice(externalId);
  const updated = await prisma.billingInvoice.updateMany({
    where: { id: invoice.id, status: "PENDING" },
    data: { status: "CANCELED", review_note: note, reviewed_by: reviewerId, reviewed_at: new Date() },
  });
  if (updated.count === 0) throw new RequestError("notPending", 409);
  await prisma.$transaction((tx) =>
    createNotificationInTransaction(tx, {
      clientId: invoice.client_id,
      type: "SUBSCRIPTION",
      title: "Obuna arizasi rad etildi",
      message: `${planName(invoice.plan)}, ${invoice.months} oy.${note ? ` Sabab: ${note}` : ""}`,
    }),
  );
  kickTelegramWorker();
}
