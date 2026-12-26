"use client";

import { useCurrencyLabel } from "@/lib/shop-locale-context";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, FileDown, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AuditLogTableProps } from "@/types/types";
import { auditSentence } from "../utils/audit-sentence";
import { useTableUtils } from "../utils/useTableUtils";
import { AuditLogFilters } from "./audit-log-filters";
import { exportToExcel } from "@/lib/excel-export";
import { UndoAuditButton } from "./undo-audit-button";

interface ExportedAuditLog {
  id: number;
  sana: string;
  foydalanuvchi: string;
  email: string;
  harakat: string;
  entity_turi: string;
  entity_id: number | string;
  ip_address: string;
}

export interface AuditLogsTableProps {
  logs: AuditLogTableProps[];
  totalPages: number;
  currentPage: number;
  totalCount: number;
  undoableIds: number[];
  cancellableIds: number[];
}

const amountFormat = new Intl.NumberFormat("en-US");

export function AuditLogsTable({
  logs,
  totalPages,
  currentPage,
  totalCount,
  undoableIds,
  cancellableIds,
}: AuditLogsTableProps) {
  const t = useTranslations("audit");
  const tCommon = useTranslations("common");
  const currencyLabel = useCurrencyLabel();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { getActionBadge, getEntityTypeName, formatDate } = useTableUtils();

  const [searchValue, setSearchValue] = React.useState(searchParams?.get("search") || "");
  const [isExporting, setIsExporting] = React.useState(false);
  const undoable = new Set(undoableIds);
  const cancellable = new Set(cancellableIds);
  // en-US grouping is identical on server and client; toLocaleString(locale) differed (3 000 000 vs 3,000,000).
  const formatAmount = (amount: number) => `${amountFormat.format(amount)} ${currencyLabel}`;
  const actorName = (log: AuditLogTableProps) =>
    log.user
      ? log.user.first_name && log.user.last_name
        ? `${log.user.first_name} ${log.user.last_name}`
        : log.user.username
      : tCommon("system");
  /** "Ali 50 000 so'm to'lov qo'shdi" — the entry in plain words. */
  const sentence = (log: AuditLogTableProps) => {
    const { key, values } = auditSentence({
      action: log.action,
      entityType: log.displayEntityType,
      who: actorName(log),
      amount: log.amount !== null ? formatAmount(log.amount) : null,
      subject: log.subjectName,
    });
    return t(key, values);
  };

  // Search handler
  const handleSearch = React.useCallback(() => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (searchValue) {
      params.set("search", searchValue);
    } else {
      params.delete("search");
    }
    params.set("page", "1");
    router.push(`?${params.toString()}`);
  }, [searchValue, searchParams, router]);

  // Pagination handler
  const handlePageChange = (page: number) => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    params.set("page", page.toString());
    router.push(`?${params.toString()}`);
  };

  // Export handler
  const handleExport = async () => {
    try {
      setIsExporting(true);
      toast.loading(tCommon("exportPreparing"));

      const params = searchParams?.toString() ?? "";
      const response = await fetch(`/api/audit-logs/export?${params}`);

      if (!response.ok) {
        throw new Error("Export failed");
      }

      const data = await response.json();
      const exportLogs: ExportedAuditLog[] = data.logs;

      // Prepare export data
      const exportData = {
        headers: [
          t("headerId"),
          t("headerDate"),
          t("headerUser"),
          t("headerEmail"),
          t("headerAction"),
          t("headerEntityType"),
          t("headerEntityId"),
          t("headerIp"),
        ],
        rows: exportLogs.map((log) => [
          log.id,
          log.sana,
          log.foydalanuvchi,
          log.email,
          log.harakat,
          log.entity_turi,
          log.entity_id,
          log.ip_address,
        ]),
        filename: `audit-logs_${new Date().toISOString().split("T")[0]}`,
      };

      await exportToExcel(exportData);
      toast.dismiss();
      toast.success(tCommon("exportSuccess", { count: exportLogs.length }));
    } catch (error) {
      console.error("Export error:", error);
      toast.dismiss();
      toast.error(tCommon("exportError"));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="grid gap-6 2xl:grid-cols-[1fr_400px]">
      {/* Main Content */}
      <div className="space-y-3 md:space-y-6">
        <Card className="gap-y-2 py-0 pt-4 md:gap-y-4 md:pt-6">
          <CardHeader className="px-2 !py-0 md:px-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-lg md:text-xl">{t("recordsCount", { count: totalCount })}</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-2 md:px-4">
            {/* Search and Actions */}
            <div className="mb-6 flex flex-col gap-2 sm:flex-row">
              <div className="relative flex flex-1 gap-2">
                <Search className="text-muted-foreground absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2" />
                <Input
                  aria-label={t("searchPlaceholder")}
                  placeholder={t("searchPlaceholder")}
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  className="h-9 pl-8"
                />
                <Button onClick={handleSearch} variant="outline" size="sm" className="h-9 w-9 sm:w-auto">
                  <Search className="h-4 w-4 sm:mr-2" />
                  <span className="hidden sm:inline">{tCommon("search")}</span>
                </Button>
              </div>
              <div className="flex justify-end gap-2">
                <div className="2xl:hidden">
                  <AuditLogFilters isMobile />
                </div>
                <Button onClick={handleExport} variant="outline" size="sm" disabled={isExporting} className="h-9">
                  <FileDown className="h-4 w-4 md:mr-2" />
                  <span className="hidden sm:inline">{t("export")}</span>
                </Button>
              </div>
            </div>

            {/* Mobile View */}
            <div className="space-y-4 pb-4 md:hidden">
              {logs.map((log) => (
                <Card key={log.id}>
                  <CardContent className="p-4 py-0">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex flex-wrap items-center gap-1">
                          {getActionBadge(log.action, log.displayEntityType)}
                          {log.sourceAction && getActionBadge(log.sourceAction, log.displayEntityType)}
                        </div>
                        <span className="text-muted-foreground text-xs">{formatDate(log.created_at)}</span>
                      </div>
                      <div>
                        <p className="text-sm font-medium">{sentence(log)}</p>
                        {log.subjectName && <p className="text-muted-foreground text-xs">{log.subjectName}</p>}
                      </div>
                      {undoable.has(log.id) && <UndoAuditButton id={log.id} />}
                      {cancellable.has(log.id) && <UndoAuditButton id={log.id} kind="cancel" />}
                      {log.ip_address && (
                        <p className="text-muted-foreground text-xs">
                          <span className="font-medium">IP:</span> {log.ip_address}
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Desktop View */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("user")}</TableHead>
                    <TableHead>{t("action")}</TableHead>
                    <TableHead>{t("details")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center">
                        {tCommon("noData")}
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="w-1/3">
                          {log.user ? (
                            <div>
                              <p className="font-medium">
                                {log.user.first_name && log.user.last_name
                                  ? `${log.user.first_name} ${log.user.last_name}`
                                  : log.user.username}
                              </p>
                              <p className="text-muted-foreground text-xs">{formatDate(log.created_at)}</p>
                            </div>
                          ) : (
                            <div>
                              <p className="font-medium">{tCommon("system")}</p>
                              <p className="text-muted-foreground text-xs">{formatDate(log.created_at)}</p>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="w-1/3 space-y-1">
                          <p className="text-sm font-medium">{sentence(log)}</p>
                          <div className="flex flex-wrap items-center gap-1">
                            {getActionBadge(log.action, log.displayEntityType)}
                            {log.sourceAction && getActionBadge(log.sourceAction, log.displayEntityType)}
                          </div>
                          {log.subjectName && <p className="text-muted-foreground pl-2 text-xs">{log.subjectName}</p>}
                        </TableCell>
                        <TableCell className="text-muted-foreground flex min-w-0 items-center justify-between text-xs">
                          <div className="flex items-end gap-2 pl-2">
                            <p className="font-medium">{getEntityTypeName(log.displayEntityType)}</p>
                            {log.amount !== null && (
                              <p className="text-muted-foreground text-xs">{formatAmount(log.amount)}</p>
                            )}
                          </div>
                          {undoable.has(log.id) && (
                            <div>
                              <UndoAuditButton id={log.id} />
                            </div>
                          )}
                          {cancellable.has(log.id) && (
                            <div className={undoable.has(log.id) ? "mt-2" : undefined}>
                              <UndoAuditButton id={log.id} kind="cancel" />
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-6 mb-3 flex items-center justify-between">
                <div className="text-muted-foreground text-sm">
                  {tCommon("pageOf", { current: currentPage, total: totalPages })}
                </div>
                <div className="flex items-center gap-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage - 1)}
                    className="h-9 px-6"
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    {tCommon("previous")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="h-9 px-6"
                  >
                    {tCommon("next")}
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Sidebar Filter - 2xl+ only */}
      <div className="hidden 2xl:block">
        <div className="sticky top-6">
          <AuditLogFilters />
        </div>
      </div>
    </div>
  );
}
