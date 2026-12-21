import { NextRequest, NextResponse } from "next/server";

import { createRequiredAuditLog } from "@/lib/audit";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/security/permissions";
import { csvLine, CSV_BOM, isExportTable } from "@/lib/shop-export/csv";
import { EXPORT_COLUMNS, readShopRows } from "@/lib/shop-export/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/clients/:id/export?table=debtors
 * SUPER_ADMIN only. Streams one shop's table as CSV and records the export in that shop's audit log.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "SUPER_ADMIN" || !can(session, "tenant.backup")) {
    return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 });
  }

  const { id: idParam } = await params;
  const clientId = Number(idParam);
  const table = request.nextUrl.searchParams.get("table") ?? "";
  if (!Number.isInteger(clientId) || clientId <= 0 || !isExportTable(table)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const client = await prisma.client.findUnique({ where: { id: clientId }, select: { id: true, slug: true } });
  if (!client) return NextResponse.json({ error: "Topilmadi" }, { status: 404 });

  await prisma.$transaction((tx) =>
    createRequiredAuditLog(tx, {
      userId: session.userId,
      clientId: client.id,
      action: "EXPORT",
      entityType: "CLIENT",
      entityId: client.id,
      description: `CSV eksport: ${table}`,
      ipAddress: request.headers.get("cf-connecting-ip") || "",
      userAgent: request.headers.get("user-agent") || "",
    }),
  );

  const columns = EXPORT_COLUMNS[table];
  const rows = readShopRows(client.id, table);
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(CSV_BOM + csvLine(columns.map((c) => c.header))));
    },
    async pull(controller) {
      try {
        const next = await rows.next();
        if (next.done) {
          controller.close();
          return;
        }
        const text = next.value.map((row) => csvLine(columns.map((c) => c.value(row)))).join("");
        controller.enqueue(encoder.encode(text));
      } catch (error) {
        console.error("CSV export failed:", error);
        controller.error(new Error("Export failed"));
      }
    },
    async cancel() {
      await rows.return(undefined);
    },
  });

  const safeSlug = client.slug.replace(/[^a-zA-Z0-9_-]/g, "") || `client-${client.id}`;
  const date = new Date().toISOString().slice(0, 10);
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeSlug}-${table}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
