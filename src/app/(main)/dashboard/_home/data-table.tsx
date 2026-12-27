"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";

import { createDashboardColumns } from "./columns";
import { DataTableView } from "./data-table.view";
import { ForceDeleteDebtorsDialog, type ForceDeleteTarget } from "@/components/debtors/force-delete-debtors-dialog";
import { deleteDebtorById, shouldPromptForceDelete } from "@/lib/debtors";
import { DebtorView } from "@/types/view";
import { rowToViewDebtor } from "@/lib/mappers/debtor.mapper";
import { invalidateRecentAuditActions } from "@/features/audit-log";
import type { DebtorEntryMode } from "@/lib/debtor-entry-mode";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

type DataTableContainerProps = {
  data: DebtorView[];
  debtLimit: number;
  debtorEntryMode?: DebtorEntryMode;
  clientId?: number;
  isSuperAdmin?: boolean;
};

type ApiDebtorRow = {
  id: number;
  first_name: string;
  last_name: string;
  phone_number: string | null;
  address: string | null;
  total_debt: number;
  is_overdue: boolean;
  created_at: string | Date;
  updated_at: string | Date;
  created_by: number;
  rating?: "high" | "medium" | "critical";
};

function parseDebtorsFromApi(json: ApiDebtorRow[], debtLimit: number): DebtorView[] {
  return json.map((debtor) =>
    rowToViewDebtor(
      {
        ...debtor,
        created_at: typeof debtor.created_at === "string" ? new Date(debtor.created_at) : debtor.created_at,
        updated_at: typeof debtor.updated_at === "string" ? new Date(debtor.updated_at) : debtor.updated_at,
      },
      { debtLimit },
    ),
  );
}

/**
 * Smart container component.
 *
 * - Owns data state
 * - Handles fetching / refreshing
 * - Search: server-side (all debtors), debounced
 * - Handles delete actions
 * - Builds table columns with business callbacks
 */
export function DataTable({
  data: initialData,
  debtLimit,
  debtorEntryMode = "standard",
  clientId,
  isSuperAdmin = false,
}: DataTableContainerProps) {
  const tDashboard = useTranslations("dashboard");
  const router = useRouter();
  const queryClient = useQueryClient();
  const [data, setData] = React.useState<DebtorView[]>(() => initialData);
  const [search, setSearch] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<DebtorView[] | null>(null);
  const [forceDeleteTarget, setForceDeleteTarget] = React.useState<ForceDeleteTarget | null>(null);

  React.useEffect(() => {
    if (!search.trim()) setData(initialData);
  }, [initialData, search]);

  // Qidiruv ketyotganda bo'sh o'rniga avvalgi ro'yxatni ko'rsatamiz (miltillash bo'lmasin)
  const displayedData = search.trim() ? (searchResults ?? data) : data;

  const fetchDebtors = React.useCallback(
    async (searchQuery?: string) => {
      const q = searchQuery?.trim().toLowerCase();
      if (!q) return initialData;

      const filterLocally = () => {
        const source = data.length ? data : initialData;
        return source.filter((d) => {
          const nameMatch =
            d.fullName?.toLowerCase().includes(q) ||
            d.firstName?.toLowerCase().includes(q) ||
            d.lastName?.toLowerCase().includes(q);
          const phoneMatch = d.phoneNumber?.toLowerCase().includes(q);
          const addressMatch = d.address?.toLowerCase().includes(q);
          return Boolean(nameMatch || phoneMatch || addressMatch);
        });
      };

      if (typeof window !== "undefined" && !navigator.onLine) {
        return filterLocally();
      }

      try {
        const url = `/api/debtors?search=${encodeURIComponent(q)}`;
        const response = await fetch(url);
        if (!response.ok) return filterLocally();
        const json = await response.json();
        return parseDebtorsFromApi(json, debtLimit);
      } catch {
        return filterLocally();
      }
    },
    [debtLimit, data, initialData],
  );

  const refreshDebtors = React.useCallback(async () => {
    try {
      if (search.trim()) {
        const parsed = await fetchDebtors(search);
        setSearchResults(parsed);
      } else {
        router.refresh();
        setSearchResults(null);
      }
    } catch (error) {
      console.error("Error refreshing debtors:", error);
    } finally {
      await invalidateRecentAuditActions(queryClient);
    }
  }, [fetchDebtors, queryClient, router, search]);

  const [searchLoading, setSearchLoading] = React.useState(false);
  React.useEffect(() => {
    if (!search.trim()) {
      setSearchResults(null);
      setSearchLoading(false);
      return;
    }
    let cancelled = false;
    setSearchLoading(true);
    void fetchDebtors(search)
      .then(
        (parsed) => {
          if (!cancelled) setSearchResults(parsed);
        },
        (err) => {
          if (!cancelled) {
            console.error("Error searching debtors:", err);
            setSearchResults([]);
          }
        },
      )
      .finally(() => {
        if (!cancelled) setSearchLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [search, fetchDebtors]);

  const handleDeleteDebtor = React.useCallback(
    async (debtorId: number) => {
      if (!confirm("Rostdan ham o'chirmoqchimisiz?")) return;

      try {
        const result = await deleteDebtorById(debtorId);

        if (!result.ok) {
          if (shouldPromptForceDelete(result)) {
            const target = displayedData.find((d) => d.id === debtorId);
            setForceDeleteTarget({
              ids: [debtorId],
              subjectLabel: target ? `${target.firstName} ${target.lastName}`.trim() : undefined,
              counts: result.counts,
            });
            return;
          }
          toast.error(result.error || tDashboard("deleteError"));
          return;
        }

        toast.success(tDashboard("deleteSuccess"));
        await refreshDebtors();
      } catch (error) {
        console.error("Error deleting debtor:", error);
        toast.error(tDashboard("deleteError"));
      }
    },
    [displayedData, refreshDebtors, tDashboard],
  );

  const handleReorder = React.useCallback(
    (rows: DebtorView[]) => {
      if (search.trim()) setSearchResults(rows);
      else setData(rows);
    },
    [search],
  );

  const columns = React.useMemo<ColumnDef<DebtorView>[]>(
    () =>
      createDashboardColumns({
        onDataChange: refreshDebtors,
        debtLimit,
        isSuperAdmin,
      }),
    [refreshDebtors, debtLimit, isSuperAdmin],
  );

  return (
    <>
      <DataTableView
        data={displayedData}
        debtLimit={debtLimit}
        columns={columns}
        onReorder={handleReorder}
        onDeleteDebtor={handleDeleteDebtor}
        onRefresh={refreshDebtors}
        search={search}
        onSearchChange={setSearch}
        searchLoading={searchLoading}
        debtorEntryMode={debtorEntryMode}
        clientId={clientId}
      />
      <ForceDeleteDebtorsDialog
        target={forceDeleteTarget}
        onOpenChange={(open) => {
          if (!open) setForceDeleteTarget(null);
        }}
        onSuccess={refreshDebtors}
      />
    </>
  );
}
