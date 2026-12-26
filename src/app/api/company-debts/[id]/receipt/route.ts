import { NextResponse } from "next/server";
import { readFile } from "fs/promises";

import { getApiErrorMessage } from "@/lib/errors";
import { companyDebtService } from "@/lib/services/company-debt.service";
import { getCompanyReceiptAbsolutePath } from "@/lib/companies/receipt-storage";
import { buildCompanyDebtReceiptFileName } from "@/lib/companies/receipt-display";
import { withApi } from "@/lib/security/guard";

export const GET = withApi<{ id: string }>({ permission: "companies.view" }, async (request, { clientId, params }) => {
  try {
    const { id } = await params;
    const debtId = Number.parseInt(id, 10);
    if (Number.isNaN(debtId)) return NextResponse.json({ error: "Noto'g'ri ID" }, { status: 400 });

    const debt = await companyDebtService.findById(clientId, debtId);
    if (!debt?.receiptPath) return NextResponse.json({ error: "Hujjat topilmadi" }, { status: 404 });

    const buffer = await readFile(getCompanyReceiptAbsolutePath(debt.receiptPath));
    const filename = buildCompanyDebtReceiptFileName({
      companyName: debt.company?.name || "kompaniya",
      debtId: debt.id,
      date: debt.createdAt,
      mime: debt.receiptMime,
      receiptPath: debt.receiptPath,
    });
    const disposition = request.nextUrl.searchParams.get("download") === "1" ? "attachment" : "inline";

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": debt.receiptMime || "application/octet-stream",
        "Content-Disposition": `${disposition}; filename="${filename.replace(/"/g, "")}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    console.error("Error reading company debt receipt:", error);
    return NextResponse.json({ error: getApiErrorMessage(error) }, { status: 500 });
  }
});
