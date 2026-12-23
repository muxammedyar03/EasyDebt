import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";
import { runCustomMigrations } from "@/lib/migrations";

/**
 * Migration API Endpoint
 *
 * Security: Requires MIGRATION_SECRET in production (Authorization header, timing-safe)
 *
 * Usage:
 *   curl -X POST https://your-domain.com/api/migrate \
 *     -H "Authorization: Bearer your-secret"
 */
export async function POST(request: Request) {
  // Security check for production
  if (process.env.NODE_ENV === "production") {
    const migrationSecret = process.env.MIGRATION_SECRET;
    if (!migrationSecret) {
      console.error("[api/migrate] MIGRATION_SECRET is not set");
      return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
    }

    const authHeader = request.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized - Missing authorization header" }, { status: 401 });
    }

    try {
      const token = authHeader.replace("Bearer ", "");
      const tokenBuffer = Buffer.from(token);
      const secretBuffer = Buffer.from(migrationSecret);
      const isValid = tokenBuffer.length === secretBuffer.length && timingSafeEqual(tokenBuffer, secretBuffer);
      if (!isValid) {
        return NextResponse.json({ error: "Unauthorized - Invalid migration secret" }, { status: 401 });
      }
    } catch {
      return NextResponse.json({ error: "Unauthorized - Invalid authorization header" }, { status: 401 });
    }
  }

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
}

// GET endpoint to check migration status
export async function GET() {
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
}
