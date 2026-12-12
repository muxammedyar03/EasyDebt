"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DataTable as DataTableNew } from "../../../../../components/data-table/data-table";
import { DataTableViewOptions } from "@/components/data-table/data-table-view-options";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { AddDebtorDialog } from "@/features/create-debtor/ui";
import { Input } from "@/components/ui/input";
import { DebtorCard } from "@/components/mobile/debtor-card";
import { QuickAddDebt } from "@/features/create-debt/ui";
import { QuickAddPayment } from "@/features/make-payment/ui";
import { useDashboardDebtorsTable } from "./use-dashboard-debtors-table";
import { DebtorView } from "@/types/view";
import type { DebtorEntryMode } from "@/lib/debtor-entry-mode";
import { useTranslations } from "next-intl";

const SEARCH_DEBOUNCE_MS = 120;

function SearchInput({
  value,
  onChange,
  loading,
}: {
  value: string;
  onChange: (v: string) => void;
  loading?: boolean;
}) {
  const [local, setLocal] = React.useState(value);
  const translate = useTranslations("home");
  React.useEffect(() => {
    setLocal(value);
  }, [value]);

  React.useEffect(() => {
    const t = setTimeout(() => onChange(local), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [local, onChange]);

  return (
    <div className="relative w-full xl:w-1/2">
      <Input
        type="text"
        className="border-border bg-background h-10 w-full pr-10 text-sm"
        placeholder={translate("searchPlaceholder")}
        value={local}
        onChange={(e) => setLocal(e.target.value)}
      />
      {(loading || local !== value) && (
        <div className="absolute top-1/2 right-3 -translate-y-1/2">
          <div className="border-primary h-5 w-5 animate-spin rounded-full border-2 border-t-transparent" />
        </div>
      )}
    </div>
  );
}

type DataTableViewProps = {
  data: DebtorView[];
  debtLimit: number;
  columns: ColumnDef<DebtorView>[];
  onReorder: (rows: DebtorView[]) => void;
  onDeleteDebtor: (debtorId: number) => void | Promise<void>;
  onRefresh: () => void | Promise<void>;
  search?: string;
  onSearchChange?: (value: string) => void;
  searchLoading?: boolean;
  debtorEntryMode?: DebtorEntryMode;
  clientId?: number;
};

/**
 * Dumb/presentational component.
 *
 * - Renders UI only
 * - Owns local UI state (filters, dialogs)
 * - Receives data and callbacks from the container
 * - Does NOT perform any data fetching or global mutations
 */
export function DataTableView({
  data,
  debtLimit,
  columns,
  onReorder,
  onDeleteDebtor,
  onRefresh,
  search: controlledSearch,
  onSearchChange,
  searchLoading = false,
  debtorEntryMode = "standard",
  clientId,
}: DataTableViewProps) {
  const tHome = useTranslations("home");
  const tCommon = useTranslations("common");
  const tDebtor = useTranslations("debtor");
  const { table, state, handlers, filteredData } = useDashboardDebtorsTable({
    data,
    columns,
    onDeleteDebtor,
    serverSearch:
      controlledSearch !== undefined && onSearchChange
        ? { value: controlledSearch, setValue: onSearchChange }
        : undefined,
  });

  const {
    isDialogOpen,
    setIsDialogOpen,
    quickDebtDialog,
    setQuickDebtDialog,
    quickPaymentDialog,
    setQuickPaymentDialog,
  } = state;

  const { handleAddDebt, handleAddPayment, handleDelete } = handlers;

  return (
    <div className="bg-card flex flex-col gap-4 rounded-xl border p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {onSearchChange ? (
          <SearchInput value={controlledSearch ?? ""} onChange={onSearchChange} loading={searchLoading} />
        ) : (
          <div className="relative w-full xl:w-1/2">
            <Input
              type="text"
              className="border-border bg-background h-10 w-full pr-10 text-sm"
              placeholder={tHome("searchPlaceholder")}
              disabled
            />
          </div>
        )}
        <DataTableViewOptions table={table} />
        <Button
          variant="outline"
          size="sm"
          className="h-10 w-10 shrink-0 sm:w-auto"
          onClick={() => setIsDialogOpen(true)}
          aria-label={tDebtor("addTitle")}
        >
          <Plus className="size-4" />
          <span className="hidden sm:inline">{tDebtor("addTitle")}</span>
        </Button>
      </div>

      <div className="grid gap-4 md:hidden">
        {(controlledSearch ?? "").trim() ? (
          filteredData.length === 0 ? (
            <div className="text-muted-foreground rounded-lg border border-dashed py-8 text-center text-sm">
              {tHome("searchNoResults")}
            </div>
          ) : (
            filteredData.map((debtor) => (
              <DebtorCard
                key={debtor.id}
                debtor={debtor}
                debtLimit={debtLimit}
                onAddDebt={handleAddDebt}
                onAddPayment={handleAddPayment}
                onDelete={handleDelete}
              />
            ))
          )
        ) : (
          <div className="bg-muted/20 flex min-h-28 flex-col items-center justify-center rounded-lg border border-dashed px-4 text-center">
            <Search aria-hidden="true" className="text-muted-foreground size-4" />
            <p className="text-muted-foreground mt-2 max-w-sm text-sm">{tHome("mobileSearchHint")}</p>
          </div>
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block">
        <DataTableNew
          dndEnabled={false}
          table={table}
          columns={columns}
          emptyMessage={tCommon("noData")}
          onReorder={(rows) => {
            onReorder(rows);
          }}
        />
        <div className="mt-2">
          <DataTablePagination table={table} />
        </div>
      </div>

      <AddDebtorDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        debtorEntryMode={debtorEntryMode}
        clientId={clientId}
        onSuccess={() => {
          void onRefresh();
        }}
      />

      {/* Quick Add Dialogs */}
      <QuickAddDebt
        open={quickDebtDialog.open}
        onOpenChange={(open) => setQuickDebtDialog({ ...quickDebtDialog, open })}
        debtorId={quickDebtDialog.debtorId}
        debtorName={quickDebtDialog.debtorName}
        onSuccess={() => {
          void onRefresh();
        }}
      />

      <QuickAddPayment
        open={quickPaymentDialog.open}
        onOpenChange={(open) => setQuickPaymentDialog({ ...quickPaymentDialog, open })}
        debtorId={quickPaymentDialog.debtorId}
        debtorName={quickPaymentDialog.debtorName}
        totalDebt={quickPaymentDialog.totalDebt}
        onSuccess={() => {
          void onRefresh();
        }}
      />
    </div>
  );
}
