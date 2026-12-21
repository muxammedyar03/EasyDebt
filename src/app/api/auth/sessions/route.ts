import { NextResponse } from "next/server";

import { createRequiredAuditLog } from "@/lib/audit";
import { getSession, SESSION_TTL_MS, setAuthCookie, signToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireClientId } from "@/lib/tenant";

export const dynamic = "force-dynamic";

/** Devices signed in to the current user's account, newest activity first. */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const since = new Date(Date.now() - SESSION_TTL_MS);
  const rows = await prisma.userSession.findMany({
    where: { user_id: session.userId, revoked_at: null, last_seen_at: { gte: since } },
    orderBy: { last_seen_at: "desc" },
    select: { id: true, user_agent: true, ip_address: true, created_at: true, last_seen_at: true },
    take: 50,
  });
  return NextResponse.json({
    // Tokens issued before device tracking have no row; the page then offers "sign out everywhere else".
    currentSessionId: session.sessionId ?? null,
    sessions: rows.map((row) => ({
      id: row.id,
      userAgent: row.user_agent,
      ipAddress: row.ip_address,
      createdAt: row.created_at,
      lastSeenAt: row.last_seen_at,
      current: row.id === session.sessionId,
    })),
  });
}

/** Sign out every other device, including old tokens that predate device tracking. */
export async function DELETE() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const clientId = requireClientId(session);
  const now = new Date();
  const revoked = await prisma.$transaction(async (tx) => {
    const result = await tx.userSession.updateMany({
      where: {
        user_id: session.userId,
        revoked_at: null,
        ...(session.sessionId ? { id: { not: session.sessionId } } : {}),
      },
      data: { revoked_at: now },
    });
    // Changing updated_at invalidates every token signed before now, legacy ones included.
    await tx.user.update({ where: { id: session.userId }, data: { updated_at: now } });
    await createRequiredAuditLog(tx, {
      userId: session.userId,
      clientId,
      action: "UPDATE",
      entityType: "USER",
      entityId: session.userId,
      newValue: { signedOutDevices: result.count },
      description: `Boshqa qurilmalardan chiqildi (${result.count})`,
    });
    return result.count;
  });
  // Keep this device signed in with a fresh token.
  await setAuthCookie(await signToken(session));
  return NextResponse.json({ ok: true, revoked });
}
