import { NextResponse } from "next/server";
import { Zip, ZipPassThrough } from "fflate";

import { createRequiredAuditLog } from "@/lib/audit";

import { prisma } from "@/lib/prisma";
import { can } from "@/lib/security/permissions";
import { csvLine, CSV_BOM, EXPORT_TABLES, isExportTable, type ExportTable } from "@/lib/shop-export/csv";
import { EXPORT_COLUMNS, readShopRows } from "@/lib/shop-export/queries";
import { withApi } from "@/lib/security/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Full export of every table, packed into one ZIP file. */
const ALL = "all";

/** Streams CSV text for one table: header line, then batches of rows. */
async function* csvChunks(clientId: number, table: ExportTable): AsyncGenerator<Uint8Array> {
  const encoder = new TextEncoder();
  const columns = EXPORT_COLUMNS[table];
  yield encoder.encode(CSV_BOM + csvLine(columns.map((c) => c.header)));
  for await (const batch of readShopRows(clientId, table)) {
    yield encoder.encode(batch.map((row) => csvLine(columns.map((c) => c.value(row)))).join(""));
  }
}

/** One ZIP entry per table, streamed; nothing is buffered beyond one batch. */
function zipStream(clientId: number): ReadableStream<Uint8Array> {
  let cancelled = false;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      const zip = new Zip((error, chunk, final) => {
        if (cancelled) return;
        if (error) controller.error(error);
        else {
          controller.enqueue(chunk);
          if (final) controller.close();
        }
      });
      void (async () => {
        try {
          for (const table of EXPORT_TABLES) {
            const entry = new ZipPassThrough(`${table}.csv`);
            zip.add(entry);
            for await (const chunk of csvChunks(clientId, table)) {
              if (cancelled) return;
              entry.push(chunk, false);
            }
            entry.push(new Uint8Array(0), true);
          }
          zip.end();
        } catch (error) {
          console.error("ZIP export failed:", error);
          if (!cancelled) controller.error(new Error("Export failed"));
        }
      })();
    },
    cancel() {
      cancelled = true;
    },
  });
}

/**
 * GET /api/clients/:id/export?table=debtors  (one CSV)
 * GET /api/clients/:id/export?table=all      (every table, as one ZIP)
 * SUPER_ADMIN only. Streams the data and records the export in that shop's audit log.
 */
export const GET = withApi<{ id: string }>(
  { permission: null, tenant: false },
  async (request, { session, params }) => {
    if (session.role !== "SUPER_ADMIN" || !can(session, "tenant.backup")) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 });
    }

    const { id: idParam } = await params;
    const clientId = Number(idParam);
    const table = request.nextUrl.searchParams.get("table") ?? "";
    if (!Number.isInteger(clientId) || clientId <= 0 || (table !== ALL && !isExportTable(table))) {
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
        description: `${table === ALL ? "Barcha jadvallar" : table} CSV eksport`,
        ipAddress: request.headers.get("cf-connecting-ip") || "",
        userAgent: request.headers.get("user-agent") || "",
      }),
    );

    const safeSlug = client.slug.replace(/[^a-zA-Z0-9_-]/g, "") || `client-${client.id}`;
    const date = new Date().toISOString().slice(0, 10);
    const filename = `${safeSlug}-${table === ALL ? "all-tables" : table}-${date}`;

    if (table === ALL) {
      return new Response(zipStream(client.id), {
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="${filename}.zip"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const rows = csvChunks(client.id, table);
    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const next = await rows.next();
          if (next.done) controller.close();
          else controller.enqueue(next.value);
        } catch (error) {
          console.error("CSV export failed:", error);
          controller.error(new Error("Export failed"));
        }
      },
      async cancel() {
        await rows.return(undefined);
      },
    });
    return new Response(body, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  },
);
