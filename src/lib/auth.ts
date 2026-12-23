import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";

import { prisma } from "@/lib/prisma";

import { createHmac } from "crypto";
import { getJwtKey } from "@/lib/security/secrets";

const authUserSelect = {
  id: true,
  username: true,
  email: true,
  role: true,
  password: true,
  client_id: true,
  is_active: true,
  updated_at: true,
  client: { select: { is_active: true } },
} as const;

function authState(user: { password: string; role: string; client_id: number; updated_at: Date }) {
  return createHmac("sha256", getJwtKey())
    .update(JSON.stringify([user.password, user.role, user.client_id, user.updated_at.toISOString()]))
    .digest("hex");
}

export interface JWTPayload {
  userId: number;
  username: string;
  email?: string | null;
  role: string;
  clientId: number;
  /** Signed-in device row; absent on tokens issued before device tracking. */
  sessionId?: string;
}

export interface SessionMeta {
  userAgent?: string | null;
  ipAddress?: string | null;
}

/** How long a device stays listed after its last request; matches the token lifetime. */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const LAST_SEEN_THROTTLE_MS = 5 * 60 * 1000;

async function requestMeta(): Promise<SessionMeta> {
  try {
    const h = await headers();
    return {
      userAgent: h.get("user-agent"),
      ipAddress: h.get("cf-connecting-ip") || h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim(),
    };
  } catch {
    // Outside a request (scripts, tests) there are no headers to read.
    return {};
  }
}

/** Reuse the caller's device row while it is still valid, otherwise open a new one. */
async function ensureDeviceSession(userId: number, sessionId: string | undefined, meta?: SessionMeta) {
  if (sessionId) {
    const existing = await prisma.userSession.findUnique({
      where: { id: sessionId },
      select: { id: true, user_id: true, revoked_at: true },
    });
    if (existing && existing.user_id === userId && !existing.revoked_at) return existing.id;
  }
  const info = meta ?? (await requestMeta());
  const created = await prisma.userSession.create({
    data: {
      user_id: userId,
      user_agent: info.userAgent?.slice(0, 400) || null,
      ip_address: info.ipAddress?.slice(0, 100) || null,
    },
    select: { id: true },
  });
  return created.id;
}

export async function signToken(payload: JWTPayload, meta?: SessionMeta): Promise<string> {
  const user = await prisma.user.findUnique({ where: { id: payload.userId }, select: authUserSelect });
  if (!user?.is_active || !user.client.is_active) throw new Error("Account unavailable");
  if (user.role !== "SUPER_ADMIN" && payload.clientId !== user.client_id) throw new Error("Forbidden tenant");
  const tenant = await prisma.client.findFirst({
    where: { id: payload.clientId, is_active: true },
    select: { id: true },
  });
  if (!tenant) throw new Error("Tenant unavailable");
  const sessionId = await ensureDeviceSession(user.id, payload.sessionId, meta);
  return new SignJWT({
    userId: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    clientId: tenant.id,
    authState: authState(user),
    sid: sessionId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience("easydebt-session")
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtKey());
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtKey(), { algorithms: ["HS256"], audience: "easydebt-session" });
    if (
      !Number.isSafeInteger(payload.userId) ||
      !Number.isSafeInteger(payload.clientId) ||
      Number(payload.userId) <= 0 ||
      Number(payload.clientId) <= 0 ||
      typeof payload.authState !== "string"
    )
      return null;
    const user = await prisma.user.findUnique({ where: { id: payload.userId as number }, select: authUserSelect });
    if (!user?.is_active || !user.client.is_active || authState(user) !== payload.authState) return null;
    if (user.role !== "SUPER_ADMIN" && payload.clientId !== user.client_id) return null;
    const tenant = await prisma.client.findFirst({
      where: { id: payload.clientId as number, is_active: true },
      select: { id: true },
    });
    if (!tenant) return null;
    let sessionId: string | undefined;
    if (typeof payload.sid === "string") {
      const device = await prisma.userSession.findUnique({
        where: { id: payload.sid },
        select: { user_id: true, revoked_at: true, last_seen_at: true },
      });
      // A device signed out from another device is rejected on its next request.
      if (!device || device.user_id !== user.id || device.revoked_at) return null;
      sessionId = payload.sid;
      if (Date.now() - device.last_seen_at.getTime() > LAST_SEEN_THROTTLE_MS) {
        await prisma.userSession
          .update({ where: { id: payload.sid }, data: { last_seen_at: new Date() } })
          .catch(() => undefined);
      }
    }
    return {
      userId: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      clientId: tenant.id,
      ...(sessionId ? { sessionId } : {}),
    };
  } catch {
    // Malformed/expired tokens and DB failures fail closed, without logging tokens.
    return null;
  }
}

export async function getSession(): Promise<JWTPayload | null> {
  const token = (await cookies()).get("auth-token")?.value;
  return token ? verifyToken(token) : null;
}

export async function setAuthCookie(token: string) {
  const cookieStore = await cookies();
  const isProductionHttps =
    process.env.NODE_ENV === "production" &&
    process.env.COOKIE_SECURE !== "false" &&
    Boolean(process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") || process.env.VERCEL);

  cookieStore.set("auth-token", token, {
    httpOnly: true,
    secure: isProductionHttps,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: "/",
  });
}

export async function clearAuthCookie() {
  const cookieStore = await cookies();
  cookieStore.delete("auth-token");
}
