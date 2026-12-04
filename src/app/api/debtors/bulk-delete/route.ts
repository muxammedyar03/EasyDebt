import { hasPermission } from "@/lib/security/permission-access";
import { can } from "@/lib/security/permissions";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getApiErrorMessage } from "@/lib/errors";
import {
  deleteEmptyRecords,
  forceDeleteDebtors,
  recordDeletionErrorResponse,
  RecordDeletionError,
  verifyForceDeleteActor,
} from "@/lib/security/delete-records";
import { getSession } from "@/lib/auth";
import { requireClientId } from "@/lib/tenant";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (session && !(await hasPermission(session, "debtors.delete")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!can(session, "records.delete")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const clientId = requireClientId(session);

    const body = (await request.json()) as {
      ids?: unknown;
      force?: unknown;
      password?: unknown;
    };
    const { ids, force = false, password } = body ?? {};

    if (
      !ids ||
      !Array.isArray(ids) ||
      ids.length === 0 ||
      ids.length > 1000 ||
      ids.some((id: unknown) => !Number.isSafeInteger(id) || Number(id) <= 0) ||
      new Set(ids).size !== ids.length
    ) {
      return NextResponse.json({ error: "Invalid ids" }, { status: 400 });
    }

    if (typeof force !== "boolean") {
      return NextResponse.json({ error: "Invalid force flag" }, { status: 400 });
    }

    if (force) {
      await verifyForceDeleteActor(session, typeof password === "string" ? password : undefined);
      const result = await forceDeleteDebtors(clientId, ids, session.userId);
      for (const externalId of result.externalIds) {
        revalidatePath(`/dashboard/default/debitor/${externalId}`);
      }
    } else {
      await deleteEmptyRecords("debtor", clientId, ids, session.userId);
    }

    // Revalidate pages that display debtor data
    revalidatePath("/dashboard/debtors");
    revalidatePath("/dashboard/default");

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    if (error instanceof RecordDeletionError) {
      const { body, status } = recordDeletionErrorResponse(error);
      return NextResponse.json(body, { status });
    }
    console.error("Error deleting debtors:", error);
    return NextResponse.json({ error: getApiErrorMessage(error) }, { status: 500 });
  }
}
