import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth";
import { isAppLocale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";

/** Remember the picked language so reminders and other server-made texts use it. */
export async function PUT(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { locale?: string } | null;
  if (!isAppLocale(body?.locale)) return NextResponse.json({ error: "Invalid locale" }, { status: 400 });
  // Raw update on purpose: changing updated_at would sign the user out on every device.
  await prisma.$executeRaw`UPDATE "users" SET "locale" = ${body.locale} WHERE "id" = ${session.userId}`;
  return NextResponse.json({ ok: true });
}
