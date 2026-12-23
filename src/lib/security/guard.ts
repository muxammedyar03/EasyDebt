import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { timingSafeEqual } from "crypto";
import { type NextRequest, NextResponse } from "next/server";

import { getSession as getSessionUncached } from "@/lib/auth";
import { requireClientId, TenantError } from "@/lib/tenant";
import { hasPermission, PermissionDenied, type PermissionKey } from "./permission-access";

/** Cached session for the current request; prevents N+1 Prisma queries. */
export const getSession = cache(getSessionUncached);

/** Permission check context. */
export interface GuardContext {
  session: Awaited<ReturnType<typeof getSession>>;
  clientId: number;
}

/** Page redirect destination for missing tenant. */
export interface PageGuardOptions {
  /** If true, bypass tenant check (SUPER_ADMIN scope). */
  tenant?: boolean;
}

/** API route error response. */
export interface ApiErrorResponse {
  error: string;
  status: number;
}

/**
 * Require page access with permission and tenant checks.
 * On success, returns {session, clientId}.
 * On failure, redirects to /auth/login (no session) or /unauthorized?need=X (no permission).
 */
export async function requirePageAccess(
  permission: PermissionKey | null,
  options: PageGuardOptions = {},
): Promise<GuardContext> {
  const session = await getSession();

  if (!session) {
    redirect("/auth/login");
  }

  if (permission && !(await hasPermission(session, permission))) {
    redirect(`/unauthorized?need=${encodeURIComponent(permission)}`);
  }

  let clientId: number;
  try {
    clientId = options.tenant === false ? 0 : requireClientId(session);
  } catch (error) {
    if (error instanceof TenantError) {
      redirect("/unauthorized?need=tenant");
    }
    throw error;
  }

  return { session, clientId };
}

/**
 * Require server action access with permission check.
 * Throws PermissionDenied if check fails (caller handles redirect/error).
 */
export async function requireActionAccess(permission: PermissionKey | null): Promise<GuardContext> {
  const session = await getSession();

  if (!session) {
    throw new Error("Unauthorized - session required");
  }

  if (permission && !(await hasPermission(session, permission))) {
    throw new PermissionDenied();
  }

  const clientId = requireClientId(session);

  return { session, clientId };
}

/** API route handler signature. */
type ApiHandler<T = unknown> = (context: {
  req: NextRequest;
  session: Awaited<ReturnType<typeof getSession>>;
  clientId: number;
  params?: Record<string, string>;
}) => Promise<T | NextResponse>;

/**
 * Wrap an API route handler with permission and tenant checks.
 * Returns 401 (no session), 403 (no permission), 400 (no tenant), or handler result.
 * Maps common errors to HTTP status codes without leaking internal details.
 */
export function withApi<T = unknown>(
  options: { permission: PermissionKey | null; tenant?: boolean },
  handler: ApiHandler<T>,
) {
  return async (req: NextRequest, context?: { params?: Record<string, string> }): Promise<NextResponse> => {
    try {
      const session = await getSession();

      if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      if (options.permission && !(await hasPermission(session, options.permission))) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      let clientId: number;
      try {
        clientId = options.tenant === false ? 0 : requireClientId(session);
      } catch (error) {
        if (error instanceof TenantError) {
          return NextResponse.json({ error: "Bad request - tenant required" }, { status: 400 });
        }
        throw error;
      }

      const result = await handler({
        req,
        session,
        clientId,
        params: context?.params,
      });

      if (result instanceof NextResponse) {
        return result;
      }

      return NextResponse.json(result);
    } catch (error) {
      // Map known errors to HTTP status codes
      if (error instanceof TenantError) {
        return NextResponse.json({ error: "Bad request - tenant required" }, { status: 400 });
      }

      if (error instanceof PermissionDenied) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      // Generic Prisma and other errors
      console.error("[API] Error:", error);
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  };
}

/**
 * Wrap an API route handler that requires a secret (e.g., cron, migrate).
 * Secret is read from Authorization header only (not query params, to avoid logs).
 * Uses timing-safe comparison.
 * Returns 401 on invalid secret, 500 if secret is not configured.
 */
export function withSecret(
  secretEnvKey: string,
  handler: (req: NextRequest, context?: { params?: Record<string, string> }) => Promise<NextResponse>,
) {
  return async (req: NextRequest, context?: { params?: Record<string, string> }): Promise<NextResponse> => {
    const isDevelopment = process.env.NODE_ENV === "development";
    const secret = process.env[secretEnvKey];

    // Development: skip auth
    if (isDevelopment) {
      console.log(`[withSecret] Development mode - skipping ${secretEnvKey} check`);
      return handler(req, context);
    }

    // Production: require secret
    if (!secret) {
      console.error(`[withSecret] ${secretEnvKey} environment variable is not set`);
      return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
    }

    // Extract from Authorization header only
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized - missing authorization header" }, { status: 401 });
    }

    try {
      const token = authHeader.replace("Bearer ", "");
      const tokenBuffer = Buffer.from(token);
      const secretBuffer = Buffer.from(secret);

      // Timing-safe comparison (requires equal length)
      if (tokenBuffer.length !== secretBuffer.length || !timingSafeEqual(tokenBuffer, secretBuffer)) {
        return NextResponse.json({ error: "Unauthorized - invalid secret" }, { status: 401 });
      }

      return handler(req, context);
    } catch (error) {
      console.error(`[withSecret] Authorization failed:`, error);
      return NextResponse.json({ error: "Unauthorized - invalid authorization header" }, { status: 401 });
    }
  };
}
