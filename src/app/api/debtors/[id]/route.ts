import { hasPermission } from "@/lib/security/permission-access";
import {
  deleteEmptyRecords,
  forceDeleteDebtors,
  recordDeletionErrorResponse,
  RecordDeletionError,
  verifyForceDeleteActor,
} from "@/lib/security/delete-records";
import { can } from "@/lib/security/permissions";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { requireClientId } from "@/lib/tenant";
import { getApiErrorMessage } from "@/lib/errors";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { debtorService } from "@/lib/services/debtor.service";
import { normalizeTags } from "@/lib/debtors/tags";

const updateDebtorSchema = z.object({
  first_name: z.string().min(1).optional(),
  last_name: z.string().min(1).optional(),
  phone_number: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  debt_limit: z.number().positive().max(99_999_999).nullable().optional(),
  note: z.string().max(2000).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
});

// GET single debtor
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (session && !(await hasPermission(session, "debtors.view")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const clientId = requireClientId(session);

    const { id } = await params;
    const debtorId = parseInt(id);
    if (isNaN(debtorId)) {
      return NextResponse.json({ error: "Noto'g'ri ID" }, { status: 400 });
    }

    const domain = await debtorService.findById(clientId, debtorId, true);
    if (!domain) {
      return NextResponse.json({ error: "Qarzdor topilmadi" }, { status: 404 });
    }

    return NextResponse.json(domain);
  } catch (error) {
    console.error("Error fetching debtor:", error);
    return NextResponse.json({ error: getApiErrorMessage(error) }, { status: 500 });
  }
}

// UPDATE debtor
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (session && !(await hasPermission(session, "debtors.edit")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const clientId = requireClientId(session);

    const { id } = await params;
    const debtorId = parseInt(id);
    if (isNaN(debtorId)) {
      return NextResponse.json({ error: "Noto'g'ri ID" }, { status: 400 });
    }

    const body = await request.json();
    const validatedData = updateDebtorSchema.parse(body);
    // Each optional field is guarded by its own shop-level switch on the permissions page.
    for (const [field, key] of [
      ["debt_limit", "debtors.own-limit"],
      ["note", "debtors.notes"],
      ["tags", "debtors.tags"],
    ] as const) {
      if (validatedData[field] !== undefined && !(await hasPermission(session, key)))
        return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
    }

    const updated = await debtorService.update(
      clientId,
      debtorId,
      {
        firstName: validatedData.first_name,
        lastName: validatedData.last_name,
        phoneNumber: validatedData.phone_number,
        address: validatedData.address,
        debtLimit: validatedData.debt_limit,
        note: validatedData.note === undefined ? undefined : validatedData.note?.trim() || null,
        tags: validatedData.tags === undefined ? undefined : normalizeTags(validatedData.tags),
      },
      session.userId,
    );

    revalidatePath("/dashboard/debtors");
    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/debtors/${updated.externalId}`);

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Ma'lumotlar noto'g'ri kiritilgan", details: error.errors }, { status: 400 });
    }
    console.error("Error updating debtor:", error);
    return NextResponse.json({ error: getApiErrorMessage(error) }, { status: 500 });
  }
}

const deleteDebtorBodySchema = z.object({
  force: z.boolean().optional().default(false),
  password: z.string().max(4096).optional(),
});

// DELETE debtor
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (session && !(await hasPermission(session, "debtors.delete")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!can(session, "records.delete")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const clientId = requireClientId(session);

    const { id } = await params;
    const debtorId = parseInt(id);
    if (isNaN(debtorId)) {
      return NextResponse.json({ error: "Noto'g'ri ID" }, { status: 400 });
    }

    let force = false;
    let password: string | undefined;
    const rawBody = await request.text();
    if (rawBody.trim()) {
      const parsedBody = deleteDebtorBodySchema.parse(JSON.parse(rawBody));
      force = parsedBody.force;
      password = parsedBody.password;
    }

    if (force) {
      await verifyForceDeleteActor(session, password);
    }

    const debtor = await debtorService.findById(clientId, debtorId, false);
    if (!debtor) {
      return NextResponse.json({ error: "Qarzdor topilmadi" }, { status: 404 });
    }

    if (force) {
      await forceDeleteDebtors(clientId, [debtorId], session.userId);
    } else {
      await deleteEmptyRecords("debtor", clientId, [debtorId], session.userId);
    }

    revalidatePath("/dashboard/debtors");
    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/debtors/${debtor.externalId}`);

    return NextResponse.json({ message: "Qarzdor o'chirildi" });
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      return NextResponse.json({ error: "Ma'lumotlar noto'g'ri kiritilgan" }, { status: 400 });
    }
    if (error instanceof RecordDeletionError) {
      const { body, status } = recordDeletionErrorResponse(error);
      return NextResponse.json(body, { status });
    }
    console.error("Error deleting debtor:", error);
    return NextResponse.json({ error: getApiErrorMessage(error) }, { status: 500 });
  }
}
