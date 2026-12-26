import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";

import { requireClientId } from "@/lib/tenant";

import { AuditUndoError, undoAuditAction } from "@/lib/audit-undo";
import { withApi } from "@/lib/security/guard";

export const POST = withApi<{ id: string }>({ permission: "audit.undo" }, async (_request, { session, params }) => {
  const { id } = await params;
  const auditId = Number(id);
  if (!Number.isSafeInteger(auditId) || auditId <= 0)
    return NextResponse.json({ error: "Noto‘g‘ri ID" }, { status: 400 });
  try {
    const result = await undoAuditAction(requireClientId(session), session.userId, auditId, session.role);
    revalidatePath("/dashboard/audit-logs");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/debtors");
    revalidatePath("/dashboard/my-debts");
    revalidatePath("/dashboard/users");
    return NextResponse.json({ id: result.id, ok: true });
  } catch (error) {
    if (error instanceof AuditUndoError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Audit undo failed:", error);
    return NextResponse.json({ error: "Serverda xatolik yuz berdi" }, { status: 500 });
  }
});
