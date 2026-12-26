import { NextResponse } from "next/server";

import { createRequiredAuditLog } from "@/lib/audit";

import { prisma } from "@/lib/prisma";
import { withApi } from "@/lib/security/guard";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Sign one of the current user's devices out. Its next request is rejected. */
export const DELETE = withApi<{ id: string }>({ permission: null }, async (_request, { session, clientId, params }) => {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (id === session.sessionId)
    return NextResponse.json({ error: "Use logout for the current device" }, { status: 400 });
  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.userSession.updateMany({
      // user_id in the filter keeps one user from touching another user's devices.
      where: { id, user_id: session.userId, revoked_at: null },
      data: { revoked_at: new Date() },
    });
    if (result.count)
      await createRequiredAuditLog(tx, {
        userId: session.userId,
        clientId,
        action: "UPDATE",
        entityType: "USER",
        entityId: session.userId,
        newValue: { signedOutDevice: id },
        description: "Qurilma tizimdan chiqarildi",
      });
    return result.count;
  });
  if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
});
