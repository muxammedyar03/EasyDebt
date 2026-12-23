import { settingsRepository } from "@/entities/settings/api/settings.repository";
import { hasPermission } from "@/lib/security/permission-access";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { requireClientId, TenantError } from "@/lib/tenant";
import { parseReportQuery } from "@/lib/report-query";
import * as ExcelJS from "exceljs";
import { getLocale, getTranslations } from "next-intl/server";
import { reportsService } from "@/lib/services/reports.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session && !(await hasPermission(session, "reports.export")))
    return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let clientId;
  try {
    clientId = requireClientId(session);
  } catch (error) {
    return NextResponse.json(
      { error: "Client context required" },
      { status: error instanceof TenantError ? error.status : 403 },
    );
  }
  const timeZone = await settingsRepository.getTimeZone(clientId);
  let query;
  try {
    query = parseReportQuery(Object.fromEntries(request.nextUrl.searchParams), timeZone);
  } catch {
    return NextResponse.json({ error: "Invalid report period" }, { status: 400 });
  }
  const t = await getTranslations("reports.excel");
  const tPayment = await getTranslations("payment");
  const locale = await getLocale();
  const dateLocale = locale === "ru" ? "ru-RU" : "uz-UZ";
  const payments: (string | number)[][] = [];
  const debts: (string | number)[][] = [];
  const methodLabel = (type: string | null) =>
    type === "CARD" ? tPayment("card") : type === "CLICK" ? tPayment("click") : tPayment("cash");
  try {
    await reportsService.exportReport(
      clientId,
      query,
      async (rows) => {
        for (const row of rows) {
          const date = new Date(row.created_at).toLocaleString(dateLocale, { timeZone });
          const amount = Number(row.amount);
          if (row.kind === "payment")
            payments.push([date, row.debtor_name, amount, methodLabel(row.payment_type), row.note ?? ""]);
          else debts.push([date, row.debtor_name, amount, row.note ?? ""]);
        }
      },
      timeZone,
    );
  } catch {
    // Never present a truncated financial export as complete.
    return NextResponse.json({ error: "Report export failed" }, { status: 500 });
  }

  const workbook = new ExcelJS.Workbook();
  const addSheet = (name: string, headers: string[], rows: (string | number)[][]) => {
    const sheet = workbook.addWorksheet(name);
    sheet.addRow(headers);
    sheet.getRow(1).font = { bold: true };
    rows.forEach((row) => sheet.addRow(row));
    headers.forEach((header, index) => {
      const widest = Math.max(header.length, ...rows.map((row) => String(row[index] ?? "").length));
      sheet.getColumn(index + 1).width = Math.min(Math.max(widest + 2, 12), 48);
    });
  };
  addSheet(t("sheetPayments"), [t("date"), t("debtor"), t("amount"), t("method"), t("note")], payments);
  addSheet(t("sheetDebts"), [t("date"), t("debtor"), t("amount"), t("note")], debts);
  const buffer = await workbook.xlsx.writeBuffer();

  return new Response(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="report-${query.date}-${query.range}.xlsx"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
