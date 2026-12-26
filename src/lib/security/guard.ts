import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { timingSafeEqual } from "crypto";
import { type NextRequest, NextResponse } from "next/server";

import { getSession as getSessionUncached, type JWTPayload } from "@/lib/auth";
import { requireClientId, TenantError } from "@/lib/tenant";
import { hasPermission, PermissionDenied, type PermissionKey } from "./permission-access";

export const getSession = cache(getSessionUncached);

export interface GuardContext {
  session: JWTPayload;
  clientId: number;
}

export async function requirePageAccess(
  permission: PermissionKey | null,
  options: { tenant?: boolean } = {},
): Promise<GuardContext> {
  const session = await getSession();
  if (!session) redirect("/auth/login");

  if (permission && !(await hasPermission(session, permission))) {
    redirect(`/unauthorized?need=${encodeURIComponent(permission)}`);
  }

  if (options.tenant === false) return { session, clientId: 0 };
  try {
    return { session, clientId: requireClientId(session) };
  } catch (error) {
    if (error instanceof TenantError) redirect("/unauthorized?need=tenant");
    throw error;
  }
}

export async function requireActionAccess(permission: PermissionKey | null): Promise<GuardContext> {
  const session = await getSession();
  if (!session) throw new Error("Unauthorized - session required");
  if (permission && !(await hasPermission(session, permission))) throw new PermissionDenied();
  return { session, clientId: requireClientId(session) };
}

export interface GuardedRouteContext<P> {
  session: JWTPayload;
  clientId: number;
  params: Promise<P>;
}

/**
 * Enforces session, permission and tenant before the handler runs. Errors thrown by the
 * handler are left to the route's own handling so existing response shapes are unchanged.
 */
export function withApi<P = Record<string, string>>(
  options: { permission: PermissionKey | null; tenant?: boolean },
  handler: (req: NextRequest, ctx: GuardedRouteContext<P>) => Promise<NextResponse>,
) {
  return async (req: NextRequest, routeCtx?: { params: Promise<P> }): Promise<NextResponse> => {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Tizimga kirishda xatolik. Iltimos, qaytadan kiring." }, { status: 401 });
    }
    if (options.permission && !(await hasPermission(session, options.permission))) {
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
    }

    let clientId = 0;
    if (options.tenant !== false) {
      try {
        clientId = requireClientId(session);
      } catch (error) {
        if (error instanceof TenantError) {
          return NextResponse.json({ error: "Client context required" }, { status: 400 });
        }
        throw error;
      }
    }

    return handler(req, {
      session,
      clientId,
      params: routeCtx?.params ?? (Promise.resolve({}) as Promise<P>),
    });
  };
}

/**
 * Machine-to-machine endpoints (cron, migrations). The secret is read from the Authorization
 * header only, never from the query string, and compared in constant time.
 */
export function withSecret<P = Record<string, string>>(
  secretEnvKey: string,
  handler: (req: NextRequest, routeCtx?: { params: Promise<P> }) => Promise<NextResponse>,
) {
  return async (req: NextRequest, routeCtx?: { params: Promise<P> }): Promise<NextResponse> => {
    if (process.env.NODE_ENV === "development") return handler(req, routeCtx);

    const secret = process.env[secretEnvKey];
    if (!secret) {
      console.error(`[withSecret] ${secretEnvKey} environment variable is not set`);
      return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
    }

    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized - missing authorization header" }, { status: 401 });
    }

    const tokenBuffer = Buffer.from(authHeader.replace("Bearer ", ""));
    const secretBuffer = Buffer.from(secret);
    if (tokenBuffer.length !== secretBuffer.length || !timingSafeEqual(tokenBuffer, secretBuffer)) {
      return NextResponse.json({ error: "Unauthorized - invalid secret" }, { status: 401 });
    }

    return handler(req, routeCtx);
  };
}
