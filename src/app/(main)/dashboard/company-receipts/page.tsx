import { hasPermission } from "@/lib/security/permission-access";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireClientId } from "@/lib/tenant";
import { CompanyReceiptsClient } from "./_components/company-receipts-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CompanyReceiptsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session || !(await hasPermission(session, "company-receipts.view"))) {
    redirect("/unauthorized?need=company-receipts.view");
  }

  const raw = Number((await searchParams).company);
  // Looked up inside the session's shop, so another shop's company id shows nothing.
  const company =
    Number.isSafeInteger(raw) && raw > 0
      ? await prisma.company.findFirst({
          where: { id: raw, client_id: requireClientId(session) },
          select: { id: true, name: true },
        })
      : null;
  return <CompanyReceiptsClient companyId={company?.id} companyName={company?.name} />;
}
