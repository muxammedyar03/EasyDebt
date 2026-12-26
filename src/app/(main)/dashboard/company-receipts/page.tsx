import { prisma } from "@/lib/prisma";
import { CompanyReceiptsClient } from "./_components/company-receipts-client";
import { requirePageAccess } from "@/lib/security/guard";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CompanyReceiptsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { clientId } = await requirePageAccess("company-receipts.view");

  const raw = Number((await searchParams).company);
  // Looked up inside the session's shop, so another shop's company id shows nothing.
  const company =
    Number.isSafeInteger(raw) && raw > 0
      ? await prisma.company.findFirst({
          where: { id: raw, client_id: clientId },
          select: { id: true, name: true },
        })
      : null;
  return <CompanyReceiptsClient companyId={company?.id} companyName={company?.name} />;
}
