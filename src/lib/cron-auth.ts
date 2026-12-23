import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";

/**
 * Cron API himoyasi
 *
 * API key orqali tekshiradi:
 * - Header: Authorization: Bearer <CRON_SECRET>
 *
 * Environment variable: CRON_SECRET (minimum 32 characters)
 *
 * Development mode'da: CRON_SECRET talab qilinmaydi (test qilish uchun)
 * Production mode'da: CRON_SECRET majburiy (Authorization header'dan olinadi, timing-safe)
 *
 * Query parameters'da secret qo'yilmaydi (logs'ga chiqmasligi uchun)
 */
export function verifyCronAuth(request: NextRequest): { authorized: boolean; error?: NextResponse } {
  const isDevelopment = process.env.NODE_ENV === "development";
  const cronSecret = process.env.CRON_SECRET;

  // Development mode'da CRON_SECRET talab qilinmaydi
  if (isDevelopment) {
    console.log("[cron-auth] Development mode - skipping authentication");
    return { authorized: true };
  }

  // Production mode'da CRON_SECRET majburiy
  if (!cronSecret) {
    console.error("[cron-auth] CRON_SECRET environment variable is not set");
    return {
      authorized: false,
      error: NextResponse.json({ error: "Server configuration error" }, { status: 500 }),
    };
  }

  // Authorization header tekshirish (timing-safe)
  const authHeader = request.headers.get("authorization");
  if (authHeader) {
    const token = authHeader.replace("Bearer ", "");
    try {
      const tokenBuffer = Buffer.from(token);
      const secretBuffer = Buffer.from(cronSecret);
      if (tokenBuffer.length === secretBuffer.length && timingSafeEqual(tokenBuffer, secretBuffer)) {
        return { authorized: true };
      }
    } catch {
      // Timing-safe comparison failed or buffer creation failed
    }
  }

  // Ruxsat berilmadi
  return {
    authorized: false,
    error: NextResponse.json({ error: "Unauthorized - Invalid or missing CRON_SECRET" }, { status: 401 }),
  };
}
