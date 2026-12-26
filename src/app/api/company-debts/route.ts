import { NextResponse } from "next/server";
import { z } from "zod";
import { revalidatePath } from "next/cache";

import { getApiErrorMessage } from "@/lib/errors";
import { companyDebtService } from "@/lib/services/company-debt.service";
import { companyService } from "@/lib/services/company.service";
import { createCompanyDebtApiSchema } from "@/lib/validation/company-debt";
import { deleteCompanyReceiptFile, saveCompanyReceipt } from "@/lib/companies/receipt-storage";
import { withApi } from "@/lib/security/guard";

export const POST = withApi({ permission: "company-debts.create" }, async (request, { session, clientId }) => {
  let uploadedPath: string | undefined;
  let debtCommitted = false;
  try {
    const contentType = request.headers.get("content-type") || "";
    let receiptMeta: {
      receiptPath?: string;
      receiptName?: string;
      receiptMime?: string;
      receiptSize?: number;
    } = {};
    let input: unknown;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const rawItems = form.get("items");
      input = {
        company_id: form.get("company_id"),
        amount: form.get("amount"),
        note: form.get("note"),
        items: typeof rawItems === "string" && rawItems ? JSON.parse(rawItems) : undefined,
      };

      const file = form.get("receipt");
      if (file instanceof File && file.size > 0) {
        const saved = await saveCompanyReceipt(file);
        uploadedPath = saved.receiptPath;
        receiptMeta = saved;
      }
    } else {
      input = await request.json();
    }

    const validated = createCompanyDebtApiSchema.parse(input);

    const company = await companyService.findById(clientId, validated.company_id, false);
    if (!company) {
      await deleteCompanyReceiptFile(uploadedPath);
      return NextResponse.json({ error: "Kompaniya topilmadi" }, { status: 404 });
    }

    const debt = await companyDebtService.create(clientId, {
      companyId: validated.company_id,
      amount: validated.amount,
      note: validated.note,
      items: validated.items ?? null,
      createdBy: session.userId,
      ...receiptMeta,
    });

    debtCommitted = true;

    revalidatePath("/dashboard/my-debts");
    revalidatePath(`/dashboard/my-debts/${company.externalId}`);

    return NextResponse.json(debt, { status: 201 });
  } catch (error) {
    if (!debtCommitted) await deleteCompanyReceiptFile(uploadedPath);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Ma'lumotlar noto'g'ri kiritilgan", details: error.errors }, { status: 400 });
    }
    console.error("Error creating company debt:", error);
    return NextResponse.json({ error: getApiErrorMessage(error) }, { status: 500 });
  }
});
