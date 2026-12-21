import { refreshDebtorStatus } from "@/lib/security/refresh-debtor-status";
import { fitsPlanLimit } from "@/lib/billing/subscription";
import { PLAN_LIMIT_DEBTORS_ERROR } from "@/lib/billing/messages";
import { hasPermission } from "@/lib/security/permission-access";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { requireClientId } from "@/lib/tenant";
import { getApiErrorMessage } from "@/lib/errors";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { debtorService } from "@/lib/services/debtor.service";

import type { Prisma } from "@prisma/client";

const createDebtorDebtItemSchema = z.object({
  amount: z.number().positive(),
  description: z.string().nullable().optional(),
});

const createDebtorSchema = z.object({
  first_name: z.string().trim().min(1),
  last_name: z.string().trim().min(1),
  phone_number: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  debt_amount: z.number().min(0).nullable().optional(),
  debt_description: z.string().nullable().optional(),
  debts: z.array(createDebtorDebtItemSchema).max(100).optional(),
});

const batchCreateDebtorsSchema = z.object({
  debtors: z.array(createDebtorSchema).min(1).max(100),
});

const postDebtorBodySchema = z.union([batchCreateDebtorsSchema, createDebtorSchema]);

type CreateDebtorInput = z.infer<typeof createDebtorSchema>;

async function createDebtorInTx(
  tx: Prisma.TransactionClient,
  validatedData: CreateDebtorInput,
  ctx: { clientId: number; userId: number; ipAddress: string; userAgent: string },
) {
  const normalizedDebts =
    validatedData.debts && validatedData.debts.length > 0
      ? validatedData.debts.map((item) => ({
          amount: item.amount,
          description: item.description?.trim() || null,
        }))
      : validatedData.debt_amount && validatedData.debt_amount > 0
        ? [
            {
              amount: validatedData.debt_amount,
              description: validatedData.debt_description?.trim() || null,
            },
          ]
        : [];
  const totalDebt = normalizedDebts.reduce((sum, item) => sum + item.amount, 0);

  const debtor = await tx.debtor.create({
    data: {
      first_name: validatedData.first_name,
      last_name: validatedData.last_name,
      phone_number: validatedData.phone_number || null,
      address: validatedData.address || null,
      total_debt: totalDebt,
      created_by: ctx.userId,
      client_id: ctx.clientId,
    },
  });

  for (const debtItem of normalizedDebts) {
    await tx.debt.create({
      data: {
        debtor_id: debtor.id,
        client_id: ctx.clientId,
        amount: debtItem.amount,
        description: debtItem.description,
        created_by: ctx.userId,
      },
    });
  }

  // A new debtor with debts starts counting from the first debt.
  if (normalizedDebts.length > 0) await refreshDebtorStatus(tx, ctx.clientId, debtor.id);

  const debtorFullName = `${validatedData.first_name} ${validatedData.last_name}`;
  await tx.auditLog.create({
    data: {
      user_id: ctx.userId,
      client_id: ctx.clientId,
      action: "CREATE",
      entity_type: "DEBTOR",
      entity_id: debtor.id,
      new_value: {
        debtor_id: debtor.id,
        first_name: validatedData.first_name,
        last_name: validatedData.last_name,
        phone_number: validatedData.phone_number || null,
        address: validatedData.address || null,
        total_debt: totalDebt,
        debts_count: normalizedDebts.length,
      },
      description: `Yangi qarzdor ${debtorFullName} yaratildi`,
      ip_address: ctx.ipAddress,
      user_agent: ctx.userAgent,
    },
  });

  return debtor;
}

/** Map DebtorDomain to API response shape (snake_case) for dashboard client (rowToViewDebtor). */
function domainToApiRow(domain: {
  id: number;
  externalId: string;
  firstName: string;
  lastName: string;
  phoneNumber: string | null;
  address: string | null;
  totalDebt: number;
  isOverdue: boolean;
  createdAt: Date;
  updatedAt: Date;
  createdBy: number;
}) {
  return {
    id: domain.id,
    external_id: domain.externalId,
    first_name: domain.firstName,
    last_name: domain.lastName,
    phone_number: domain.phoneNumber,
    address: domain.address,
    total_debt: domain.totalDebt,
    is_overdue: domain.isOverdue,
    created_at: domain.createdAt,
    updated_at: domain.updatedAt,
    created_by: domain.createdBy,
  };
}

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (session && !(await hasPermission(session, "debtors.view")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const clientId = requireClientId(session);

    const search = request.nextUrl.searchParams.get("search")?.trim();
    if (search) {
      const result = await debtorService.findMany(clientId, { search }, { page: 1, limit: 250 });
      const debtors = result.data.map(domainToApiRow);
      return NextResponse.json(debtors);
    }

    const debtors = await debtorService.getDebtorsWithOverdueForApi(clientId);
    return NextResponse.json(debtors);
  } catch (error) {
    console.error("Error fetching debtors:", error);
    return NextResponse.json({ error: getApiErrorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    // Get user session
    const session = await getSession();
    if (session && !(await hasPermission(session, "debtors.create")))
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
    if (!session) {
      return NextResponse.json({ error: "Tizimga kirishda xatolik. Iltimos, qaytadan kiring." }, { status: 401 });
    }

    const clientId = requireClientId(session);

    const body = await request.json();
    const parsedBody = postDebtorBodySchema.parse(body);

    const adding = "debtors" in parsedBody ? parsedBody.debtors.length : 1;
    if (!(await fitsPlanLimit(clientId, "debtors", adding))) {
      return NextResponse.json({ error: PLAN_LIMIT_DEBTORS_ERROR, code: "PLAN_LIMIT" }, { status: 402 });
    }

    const txContext = {
      clientId,
      userId: session.userId,
      ipAddress: request.headers.get("cf-connecting-ip") || "",
      userAgent: request.headers.get("user-agent") || "",
    };

    if ("debtors" in parsedBody) {
      const createdDebtors = await prisma.$transaction(async (tx) => {
        const results = [];
        for (const item of parsedBody.debtors) {
          results.push(await createDebtorInTx(tx, item, txContext));
        }
        return results;
      });

      revalidatePath("/dashboard/debtors");
      revalidatePath("/dashboard/default");

      return NextResponse.json({ debtors: createdDebtors, count: createdDebtors.length }, { status: 201 });
    }

    const result = await prisma.$transaction((tx) => createDebtorInTx(tx, parsedBody, txContext));

    // Revalidate pages that display debtor data
    revalidatePath("/dashboard/debtors");
    revalidatePath("/dashboard/default");

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Ma'lumotlar noto'g'ri kiritilgan", details: error.errors }, { status: 400 });
    }

    console.error("Error creating debtor:", error);

    if (error && typeof error === "object" && "code" in error) {
      const prismaError = error as { code: string };
      if (prismaError.code === "P2003") {
        return NextResponse.json({ error: "Tizimga kirishda xatolik. Iltimos, qaytadan kiring." }, { status: 401 });
      }
    }

    return NextResponse.json({ error: getApiErrorMessage(error) }, { status: 500 });
  }
}
