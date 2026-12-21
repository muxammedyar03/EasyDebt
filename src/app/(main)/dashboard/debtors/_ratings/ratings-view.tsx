import { debtorService } from "@/lib/services/debtor.service";
import { CustomersTableWrap } from "./customers-table-wrap";

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** The former "Mijozlar reytingi" page, now a view of the debtors page (?view=ratings). */
export async function RatingsView({ clientId, params }: { clientId: number; params: Params }) {
  const page = Math.max(1, parseInt(one(params.page) || "1") || 1);
  const search = one(params.search) || "";
  const rawRating = one(params.rating);
  const rating = rawRating === "high" || rawRating === "medium" || rawRating === "critical" ? rawRating : undefined;
  const pageSize = 20;
  const rawSort = one(params.sortField);
  const sortField = (["date", "name", "days", "payments", "debt"].includes(rawSort ?? "") ? rawSort : "date") as
    | "date"
    | "name"
    | "days"
    | "payments"
    | "debt";
  const rawOrder = one(params.sortOrder);
  const sortOrder = rawOrder === "asc" ? "asc" : "desc";

  const result = await debtorService.getCustomerRatings(
    clientId,
    { search: search || undefined, rating },
    { page, sortBy: sortField, sortOrder, limit: pageSize },
  );
  const totalDebtorsCount = await debtorService.debtorsCount(clientId);

  return (
    <CustomersTableWrap
      initialCustomers={result.data}
      initialCurrentPage={page}
      initialTotalPages={Math.ceil(result.total / pageSize)}
      totalDebtorsCount={totalDebtorsCount}
      goodCount={result.counts.high}
      averageCount={result.counts.medium}
      badCount={result.counts.critical}
    />
  );
}
