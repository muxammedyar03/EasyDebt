"use client";

import { useMoney } from "@/lib/shop-locale-context";
import * as React from "react";
import { Minus, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";

import { DataTable } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AddCompanyDebtDialog } from "@/features/create-company-debt";
import { AddCompanyPaymentDialog } from "@/features/make-company-payment";
import { COMPANY_QUERY_KEY } from "@/features/view-company";
import type { CompanyView } from "@/types/view/company.view";

type CompaniesTableProps = {
  companies: CompanyView[];
};

/**
 * Desktop table for the "My debts" page. It has the same layout as the debtors table on the
 * dashboard: index, name, phone, amount, status and the quick debt / payment buttons.
 */
export function CompaniesTable({ companies }: CompaniesTableProps) {
  const t = useTranslations("myDebts");
  const money = useMoney();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [debtCompany, setDebtCompany] = React.useState<CompanyView | null>(null);
  const [payCompany, setPayCompany] = React.useState<CompanyView | null>(null);

  const refresh = React.useCallback(
    (companyId: number) => {
      router.refresh();
      queryClient.invalidateQueries({ queryKey: [COMPANY_QUERY_KEY, companyId] });
    },
    [router, queryClient],
  );

  const columns = React.useMemo<ColumnDef<CompanyView>[]>(
    () => [
      {
        id: "index",
        header: () => <span className="w-5">{t("colIndex")}</span>,
        cell: ({ row }) => <div>{row.index + 1}</div>,
      },
      {
        accessorKey: "name",
        header: () => t("colCompany"),
        cell: ({ row }) => <div className="text-base font-semibold">{row.original.name}</div>,
      },
      {
        accessorKey: "phoneNumber",
        header: () => t("colPhone"),
        cell: ({ row }) => (
          <div className="w-32">
            <Badge variant="outline" className="text-muted-foreground px-1.5">
              {row.original.phoneDisplay || row.original.phoneNumber || "—"}
            </Badge>
          </div>
        ),
      },
      {
        accessorKey: "address",
        header: () => t("address"),
        cell: ({ row }) => (
          <Badge variant="outline" className="text-muted-foreground px-1.5">
            {row.original.address || "—"}
          </Badge>
        ),
      },
      {
        accessorKey: "totalDebt",
        header: () => <div className="w-full text-right">{t("colDebt")}</div>,
        cell: ({ row }) => (
          <div className="text-right text-base font-bold tabular-nums">{money(row.original.totalDebt)}</div>
        ),
      },
      {
        accessorKey: "lastPaymentDate",
        header: () => t("colLastPayment"),
        cell: ({ row }) => (
          <span className="text-muted-foreground tabular-nums">{row.original.lastPaymentDateFormatted || "—"}</span>
        ),
      },
      {
        id: "status",
        header: () => t("colStatus"),
        cell: ({ row }) => {
          const isDebtor = row.original.totalDebt > 0;
          return (
            <Badge
              variant="default"
              className={
                isDebtor
                  ? "border-red-500/50 bg-red-600/10 py-1 text-red-700"
                  : "border-green-500/50 bg-green-600/10 py-1 text-green-700"
              }
            >
              {row.original.statusBadge.label}
            </Badge>
          );
        },
      },
      {
        id: "actions-buttons",
        header: () => t("colActions"),
        cell: ({ row }) => (
          <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
            <Button variant="outline" onClick={() => setDebtCompany(row.original)}>
              <Plus className="h-4 w-4" /> {t("debtShort")}
            </Button>
            <Button variant="outline" onClick={() => setPayCompany(row.original)}>
              <Minus className="h-4 w-4" /> {t("paymentShort")}
            </Button>
          </div>
        ),
      },
    ],
    [t, money],
  );

  const table = useReactTable({
    data: companies,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    getRowId: (row) => String(row.id),
  });

  return (
    <>
      <DataTable
        table={table}
        columns={columns}
        dndEnabled={false}
        emptyMessage={t("emptyCompanies")}
        onRowClick={(company) => router.push(`/dashboard/my-debts/${company.externalId}`)}
      />

      {debtCompany && (
        <AddCompanyDebtDialog
          open={Boolean(debtCompany)}
          onOpenChange={(open) => !open && setDebtCompany(null)}
          companyId={debtCompany.id}
          companyName={debtCompany.name}
          onSuccess={() => refresh(debtCompany.id)}
        />
      )}

      {payCompany && (
        <AddCompanyPaymentDialog
          open={Boolean(payCompany)}
          onOpenChange={(open) => !open && setPayCompany(null)}
          balance={payCompany.totalDebt}
          companyId={payCompany.id}
          companyName={payCompany.name}
          onSuccess={() => refresh(payCompany.id)}
        />
      )}
    </>
  );
}
