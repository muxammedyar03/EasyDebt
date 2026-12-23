import { NextResponse } from "next/server";

import { createRequiredAuditLog } from "@/lib/audit";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireClientId } from "@/lib/tenant";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Sign one of the current user's devices out. Its next request is rejected. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const clientId = requireClientId(session);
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
}
