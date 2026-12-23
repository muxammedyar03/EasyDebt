"use client";

import { AlertTriangle, CheckCircle2, CircleDollarSign, Clock } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

/** One status vocabulary for debtors and companies, so every page shows the same colour and icon. */
export type DebtStatus = "paid" | "overdue" | "overLimit" | "debtor";

export function getDebtStatus({
  totalDebt,
  isOverdue,
  debtLimit,
}: {
  totalDebt: number;
  isOverdue?: boolean;
  debtLimit?: number | null;
}): DebtStatus {
  if (totalDebt <= 0) return "paid";
  if (isOverdue) return "overdue";
  if (debtLimit != null && debtLimit > 0 && totalDebt > debtLimit) return "overLimit";
  return "debtor";
}

const STYLES: Record<DebtStatus, { className: string; icon: typeof Clock }> = {
  paid: {
    className: "border-green-600/30 bg-green-600/15 text-green-700 dark:text-green-400",
    icon: CheckCircle2,
  },
  overdue: {
    className: "border-red-600/30 bg-red-600/15 text-red-700 dark:text-red-400",
    icon: Clock,
  },
  overLimit: {
    className: "border-orange-600/30 bg-orange-500/15 text-orange-700 dark:text-orange-400",
    icon: AlertTriangle,
  },
  debtor: {
    className: "border-amber-600/30 bg-amber-500/15 text-amber-800 dark:text-amber-300",
    icon: CircleDollarSign,
  },
};

export function DebtStatusBadge({
  status,
  className,
  compact = false,
}: {
  status: DebtStatus;
  className?: string;
  /** Icon only, with the label kept for screen readers and the tooltip. */
  compact?: boolean;
}) {
  const t = useTranslations("status");
  const { className: tone, icon: Icon } = STYLES[status];
  const label = t(status);
  return (
    <span
      title={label}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1 rounded-xl border px-2 text-xs font-medium whitespace-nowrap",
        tone,
        compact && "w-7 justify-center px-0",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {compact ? <span className="sr-only">{label}</span> : label}
    </span>
  );
}
