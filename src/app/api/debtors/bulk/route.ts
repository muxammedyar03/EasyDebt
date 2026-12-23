import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createRequiredAuditLog } from "@/lib/audit";
import { getSession } from "@/lib/auth";
import { normalizeTags } from "@/lib/debtors/tags";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/security/permission-access";
import { signShareToken } from "@/lib/share-token";
import { requireClientId } from "@/lib/tenant";

const ids = z.array(z.number().int().positive()).min(1).max(200);
const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("tag"), ids, tag: z.string().trim().min(1).max(32), mode: z.enum(["add", "remove"]) }),
  z.object({
    action: z.literal("reminder"),
    ids,
    reminder_at: z.string().datetime({ offset: true }),
    note: z.string().max(500).nullable().optional(),
  }),
  z.object({ action: z.literal("share"), ids }),
]);

const NEEDS = {
  tag: "debtors.tags",
  reminder: "reminders.manage",
  share: "debtors.share",
} as const;

/** One action on many debtors of the current shop: tag, set a reminder, or make share links. */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ma'lumotlar noto'g'ri" }, { status: 400 });
  const body = parsed.data;
  if (!(await hasPermission(session, "debtors.bulk")) || !(await hasPermission(session, NEEDS[body.action])))
    return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
  const clientId = requireClientId(session);

  // Only this shop's debtors are touched; ids from another shop are silently left out.
  const debtors = await prisma.debtor.findMany({
    where: { id: { in: body.ids }, client_id: clientId },
    select: { id: true, external_id: true, first_name: true, last_name: true, phone_number: true, tags: true },
  });
  if (!debtors.length) return NextResponse.json({ error: "Qarzdor topilmadi" }, { status: 404 });

  if (body.action === "share") {
    const links = await Promise.all(
      debtors.map(async (debtor) => ({
        id: debtor.id,
        name: `${debtor.first_name} ${debtor.last_name}`.trim(),
        phone: debtor.phone_number,
        path: `/share/debitor/${debtor.external_id}?token=${encodeURIComponent(
          await signShareToken(debtor.external_id, clientId, session.userId),
        )}`,
      })),
    );
    return NextResponse.json({ links });
  }

  if (body.action === "tag") {
    const [tag] = normalizeTags([body.tag]);
    await prisma.$transaction(async (tx) => {
      for (const debtor of debtors) {
        const has = debtor.tags.some((t) => t.toLowerCase() === tag.toLowerCase());
        if (body.mode === "add" ? has : !has) continue;
        const tags =
          body.mode === "add"
            ? normalizeTags([...debtor.tags, tag])
            : debtor.tags.filter((t) => t.toLowerCase() !== tag.toLowerCase());
        if (body.mode === "add" && tags.length > 10) continue;
        await tx.debtor.update({ where: { id: debtor.id, client_id: clientId }, data: { tags } });
        await createRequiredAuditLog(tx, {
          clientId,
          userId: session.userId,
          action: "UPDATE",
          entityType: "DEBTOR",
          entityId: debtor.id,
          oldValue: { tags: debtor.tags },
          newValue: { tags },
          description: `Qarzdor ${debtor.first_name} ${debtor.last_name} teglari yangilandi`,
        });
      }
    });
    revalidatePath("/dashboard/debtors");
    return NextResponse.json({ ok: true, count: debtors.length });
  }

  const reminderAt = new Date(body.reminder_at);
  if (reminderAt.getTime() < Date.now() - 60_000)
    return NextResponse.json({ error: "Eslatma vaqti o'tib ketgan" }, { status: 400 });
  await prisma.$transaction(async (tx) => {
    for (const debtor of debtors) {
      const row = await tx.paymentReminder.create({
        data: {
          client_id: clientId,
          debtor_id: debtor.id,
          created_by: session.userId,
          reminder_at: reminderAt,
          note: body.note?.trim() || null,
          status: "PENDING",
        },
      });
      await createRequiredAuditLog(tx, {
        clientId,
        userId: session.userId,
        action: "CREATE",
        entityType: "PAYMENT_REMINDER",
        entityId: row.id,
        newValue: { debtor_id: debtor.id, reminder_at: row.reminder_at, note: row.note },
        description: `To'lov eslatmasi #${row.id} yaratildi`,
      });
    }
  });
  revalidatePath("/dashboard/debtors");
  revalidatePath("/dashboard");
  return NextResponse.json({ ok: true, count: debtors.length });
}
