import { CompanyDebtsReportClient } from "./_components/company-debts-report-client";
import { requirePageAccess } from "@/lib/security/guard";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CompanyDebtsReportPage() {
  await requirePageAccess("company-reports.view");
  return <CompanyDebtsReportClient />;
}
