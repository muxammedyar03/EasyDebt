import { NextResponse } from "next/server";

import type { RecentAuditActionsResponse } from "@/entities/audit-log/model";

import { getApiErrorMessage } from "@/lib/errors";
import { hasPermission } from "@/lib/security/permission-access";
import { auditLogService } from "@/lib/services/audit-log.service";
import { withApi } from "@/lib/security/guard";

export const GET = withApi({ permission: "audit.view" }, async (_request, { session, clientId }) => {
  try {
    const [canUndo, canCancel] = await Promise.all([
      hasPermission(session, "audit.undo"),
      hasPermission(session, "audit.cancel"),
    ]);
    const actions = await auditLogService.getRecentActions({
      clientId,
      actorRole: session.role,
      canUndo,
      canCancel,
    });
    const response: RecentAuditActionsResponse = { actions };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error fetching recent audit actions:", error);
    return NextResponse.json({ error: getApiErrorMessage(error) }, { status: 500 });
  }
});
