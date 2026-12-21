import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { setAuthCookie, signToken } from "@/lib/auth";
import { createTrialSubscription } from "@/lib/billing/subscription";
import { isSelfRegistrationEnabled, OWNER_PHONE_SETTING_KEY } from "@/lib/clients/registration";
import { seedClientSettings, slugifyClientName } from "@/lib/clients/seed-client-settings";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { takeAnonymousAttempt } from "@/lib/security/rate-limit";
import { CURRENCY_SETTING_KEY } from "@/lib/shop-locale";
import { registerSchema } from "@/lib/validation/register";

function callerIp(req: NextRequest): string {
  return req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

async function uniqueSlug(tx: Prisma.TransactionClient, name: string): Promise<string> {
  const base = slugifyClientName(name);
  let slug = base;
  let suffix = 1;
  while (await tx.client.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${base}-${suffix++}`;
  }
  return slug;
}

/** A new shop owner signs up: creates the shop, its owner (ADMIN) and a trial subscription, then signs in. */
export async function POST(req: NextRequest) {
  if (!isSelfRegistrationEnabled()) {
    return NextResponse.json({ error: "registrationClosed" }, { status: 403 });
  }

  try {
    const ip = callerIp(req);
    if (!(await takeAnonymousAttempt("register", ip))) {
      return NextResponse.json({ error: "tooManyAttempts" }, { status: 429 });
    }

    const input = registerSchema.parse(await req.json());
    const username = input.username;

    const taken = await prisma.user.findFirst({
      where: { username: { equals: username, mode: "insensitive" } },
      select: { id: true },
    });
    if (taken) return NextResponse.json({ error: "usernameTaken", field: "username" }, { status: 409 });

    const passwordHash = await hashPassword(input.password);

    const { client, user } = await prisma.$transaction(async (tx) => {
      const client = await tx.client.create({
        data: { name: input.shopName, slug: await uniqueSlug(tx, input.shopName), is_active: true },
      });
      await seedClientSettings(client.id, tx);
      await tx.settings.createMany({
        data: [
          { client_id: client.id, key: CURRENCY_SETTING_KEY, value: input.currency },
          { client_id: client.id, key: OWNER_PHONE_SETTING_KEY, value: input.phone },
        ],
        skipDuplicates: true,
      });
      const user = await tx.user.create({
        data: {
          username,
          password: passwordHash,
          role: "ADMIN",
          first_name: input.firstName,
          last_name: input.lastName || null,
          is_active: true,
          client_id: client.id,
        },
      });
      await createTrialSubscription(tx, client.id);
      await tx.auditLog.create({
        data: {
          client_id: client.id,
          user_id: user.id,
          action: "CREATE",
          entity_type: "CLIENT",
          entity_id: client.id,
          new_value: { id: client.id, name: client.name, slug: client.slug, owner: user.username },
          description: `Magazin o'zi ro'yxatdan o'tdi: ${client.name}`,
          ip_address: ip === "unknown" ? "" : ip,
          user_agent: req.headers.get("user-agent") || "",
        },
      });
      return { client, user };
    });

    const token = await signToken({
      userId: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      clientId: client.id,
    });
    await setAuthCookie(token);

    return NextResponse.json({ ok: true, redirectTo: "/dashboard/default" }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const first = error.errors[0];
      return NextResponse.json(
        { error: first?.message && !first.message.includes(" ") ? first.message : "invalid", field: first?.path[0] },
        { status: 400 },
      );
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "usernameTaken", field: "username" }, { status: 409 });
    }
    console.error("Register error:", error);
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
