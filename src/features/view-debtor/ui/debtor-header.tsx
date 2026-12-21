"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, FileText, History, MoreHorizontal, Plus, Minus, Printer, Share2 } from "lucide-react";
import { useCan } from "@/lib/permissions-context";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ViewDebtorValue } from "../model";

export interface ViewDebtorHeaderProps {
  value: ViewDebtorValue;
  onAddDebt: () => void;
  onAddPayment: () => void;
  onExport: () => Promise<void>;
  onPrintReceipt?: () => void;
  onShareProfile?: () => void;
}

export function ViewDebtorHeader({
  value,
  onAddDebt,
  onAddPayment,
  onExport,
  onPrintReceipt,
  onShareProfile,
}: ViewDebtorHeaderProps) {
  const router = useRouter();
  const t = useTranslations("debtor");
  const tCommon = useTranslations("common");
  const tAudit = useTranslations("audit");
  const canViewAudit = useCan("audit.view");
  const { debtor } = value;

  return (
    <div className="flex w-full flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.back()}
          aria-label={tCommon("previous")}
          className="shrink-0"
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold tracking-tight md:text-2xl">
            {debtor.firstName} {debtor.lastName}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">{debtor.phoneNumber || t("noPhone")}</p>
        </div>
      </div>

      <div className="flex w-full items-center gap-2 md:w-auto md:shrink-0">
        <Button variant="outline" className="h-10 min-w-0 flex-1 gap-2 md:flex-none" onClick={onAddDebt}>
          <Plus className="size-4" />
          <span className="md:hidden">{t("debtShort")}</span>
          <span className="hidden md:inline">{t("addDebt")}</span>
        </Button>
        <Button className="h-10 min-w-0 flex-1 gap-2 md:flex-none" onClick={onAddPayment}>
          <Minus className="size-4" />
          <span className="md:hidden">{t("paymentShort")}</span>
          <span className="hidden md:inline">{t("addPayment")}</span>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="size-10 shrink-0"
              aria-label={tCommon("actions")}
              title={tCommon("actions")}
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {onShareProfile && (
              <DropdownMenuItem onSelect={() => onShareProfile()}>
                <Share2 className="mr-2 size-4" />
                {t("shareProfile")}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              onSelect={async (event) => {
                event.preventDefault();
                await onExport();
              }}
            >
              <FileText className="mr-2 size-4" />
              {t("pdfExport")}
            </DropdownMenuItem>
            {onPrintReceipt && (
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault();
                  onPrintReceipt();
                }}
              >
                <Printer className="mr-2 size-4" />
                {t("printReceipt")}
              </DropdownMenuItem>
            )}
            {canViewAudit && (
              <DropdownMenuItem onSelect={() => router.push(`/dashboard/audit-logs?debtor=${debtor.id}`)}>
                <History className="mr-2 size-4" />
                {tAudit("auditForDebtor")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
