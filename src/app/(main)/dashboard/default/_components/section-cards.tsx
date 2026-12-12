"use client";

import { Users, TrendingUp, TrendingDown } from "lucide-react";
import { useTranslations } from "next-intl";

import { SectionCard } from "../../_components/section-card";
import { DebtorStats } from "@/types/domain/debtor.domain";

export function SectionCards({ stats }: { stats: DebtorStats }) {
  const t = useTranslations("home");

  return (
    <div className="grid grid-cols-1 gap-3 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
      <SectionCard
        title={t("totalDebtors")}
        count={stats.totalDebtors}
        icon={<Users className="size-4" />}
        description={t("registeredInSystem")}
        color="text-muted-foreground"
      />

      <SectionCard
        title={t("totalDebt")}
        amount={stats.totalDebt}
        isHide
        icon={<TrendingUp className="size-4" />}
        description={t("debtRecords", { count: stats.totalDebtsCount })}
        color="text-muted-foreground"
      />

      <SectionCard
        title={t("todayPayments")}
        amount={stats.todayPaymentsAmount}
        isHide
        defaultVisible
        icon={<TrendingUp className="size-4" />}
        description={t("paymentCount", { count: stats.todayPaymentsCount })}
        color="text-muted-foreground"
      />

      <SectionCard
        title={t("todayDebts")}
        amount={stats.todayDebtsAmount}
        isHide
        defaultVisible
        icon={<TrendingDown className="size-4" />}
        description={t("debtCount", { count: stats.todayDebtsCount })}
        color="text-muted-foreground"
      />
    </div>
  );
}
