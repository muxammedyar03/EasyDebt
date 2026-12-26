import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createRequiredAuditLog } from "@/lib/audit";
import { getSession, setAuthCookie, signToken } from "@/lib/auth";
import { accountShopsWhere, getManagedAccountRoot } from "@/lib/billing/account";
import { prisma } from "@/lib/prisma";

const changeClientSchema = z.object({
  clientId: z.number().int().positive(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // The super admin may open any shop; a main-shop admin may move between the account's own shops.
    const accountRoot = session.role === "SUPER_ADMIN" ? null : await getManagedAccountRoot(session.userId);
    if (session.role !== "SUPER_ADMIN" && accountRoot === null) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const { clientId } = changeClientSchema.parse(body);

    const client = await prisma.client.findFirst({
      where: accountRoot === null ? { id: clientId } : { AND: [{ id: clientId }, accountShopsWhere(accountRoot)] },
      select: { id: true, name: true, slug: true, is_active: true },
    });

    if (!client || !client.is_active) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }

    const previousClientId = session.clientId;

    const token = await signToken({
      userId: session.userId,
      username: session.username,
      email: session.email,
      role: session.role,
      clientId: client.id,
    });
    await createRequiredAuditLog(prisma, {
      userId: session.userId,
      clientId: client.id,
      action: "UPDATE",
      entityType: "CLIENT",
      entityId: client.id,
      oldValue: { clientId: previousClientId },
      newValue: { clientId: client.id, name: client.name },
      description: `Magazin almashtirildi: ${client.name}`,
      ipAddress: req.headers.get("cf-connecting-ip") || "",
      userAgent: req.headers.get("user-agent") || "",
    });
    await setAuthCookie(token);

    return NextResponse.json({
      client: {
        id: client.id,
        name: client.name,
        slug: client.slug,
        is_active: client.is_active,
      },
      warning: client.is_active ? null : "Bu magazin nofaol",
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Validation error", details: error.errors }, { status: 400 });
    }
    console.error("Change client error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
