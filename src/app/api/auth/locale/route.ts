import { NextResponse } from "next/server";

import { isAppLocale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { withApi } from "@/lib/security/guard";

/** Remember the picked language so reminders and other server-made texts use it. */
export const PUT = withApi({ permission: null, tenant: false }, async (request, { session }) => {
  const body = (await request.json().catch(() => null)) as { locale?: string } | null;
  if (!isAppLocale(body?.locale)) return NextResponse.json({ error: "Invalid locale" }, { status: 400 });
  // Raw update on purpose: changing updated_at would sign the user out on every device.
  await prisma.$executeRaw`UPDATE "users" SET "locale" = ${body.locale} WHERE "id" = ${session.userId}`;
  return NextResponse.json({ ok: true });
});
