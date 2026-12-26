import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { runCustomMigrations } from "@/lib/migrations";
import { withSecret } from "@/lib/security/guard";

/**
 * Migration API Endpoint
 *
 * Security: both GET and POST require MIGRATION_SECRET (Authorization: Bearer, timing-safe).
 * Skipped only when NODE_ENV=development (see withSecret).
 *
 * Usage:
 *   curl -X POST https://your-domain.com/api/migrate \
 *     -H "Authorization: Bearer your-secret"
 */
export const POST = withSecret("MIGRATION_SECRET", async () => {
  try {
    console.log("🚀 Running migrations via API...");
    await runCustomMigrations(prisma);

    return NextResponse.json({
      success: true,
      message: "All migrations completed successfully",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("❌ Migration failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    );
  }
});

// GET endpoint to check migration status
export const GET = withSecret("MIGRATION_SECRET", async () => {
  try {
    const migrations = await prisma.$queryRaw<Array<{ id: number; name: string; created_at: Date }>>`
      SELECT id, name, created_at
      FROM _custom_migrations
      ORDER BY created_at DESC
      LIMIT 10
    `;

    return NextResponse.json({
      success: true,
      count: migrations.length,
      latest: migrations,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
});
