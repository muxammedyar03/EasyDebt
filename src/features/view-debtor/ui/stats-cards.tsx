"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BadgeDollarSign,
  Banknote,
  Calendar1Icon,
  CalendarClock,
  ChartNoAxesCombined,
  FileText,
  HandCoinsIcon,
} from "lucide-react";
import { formatDateUz } from "@/lib/format";
import { useMoney } from "@/lib/shop-locale-context";
import type { ViewDebtorValue } from "../model";

export interface ViewStatsCardsProps {
  value: ViewDebtorValue;
  variant?: "dashboard" | "public";
}

const RATING_LABEL_KEYS = {
  Yomon: "bad",
  "O'rtacha": "average",
  Yaxshi: "good",
  "A'lo": "excellent",
} as const;

export function ViewStatsCards({ value, variant = "public" }: ViewStatsCardsProps) {
  const money = useMoney();
  const { debtor, stats, rating, firstDebtDate, daysSinceFirstDebt, lastPayment, nextDueDate } = value;
  const t = useTranslations("stats");
  const tRating = useTranslations("rating");
  const tCommon = useTranslations("common");
  const ratingLabelKey = RATING_LABEL_KEYS[rating.label] ?? "good";
  const dashboardStyle = variant === "dashboard";
  const iconClass = dashboardStyle ? "size-4 text-muted-foreground" : "size-4 text-indigo-500";
  const cardSurface = dashboardStyle ? "border-border bg-card shadow-none" : "";
  const amountClass = dashboardStyle ? "text-2xl font-semibold tabular-nums text-foreground" : "text-2xl font-bold";

  return (
    <div className={`grid gap-3 md:grid-cols-3 xl:grid-cols-4 ${dashboardStyle ? "md:gap-4" : ""}`}>
      <Card className={`col-span-full gap-1 py-4 xl:col-span-2 ${cardSurface}`}>
        <CardHeader className="flex items-center justify-between">
          <CardTitle>{t("info")}</CardTitle>
          <FileText className={iconClass} />
        </CardHeader>
        <CardContent className="space-y-2 pt-2">
          <div className="flex items-start justify-between gap-4">
            <span className="text-muted-foreground">{t("address")}</span>
            <span className="text-right">{debtor.address || "—"}</span>
          </div>
          <div className="flex items-start justify-between gap-4">
            <span className="text-muted-foreground">{t("debtorAddedAt")}</span>
            <span className="text-right tabular-nums">{formatDateUz(new Date(debtor.createdAt))}</span>
          </div>
        </CardContent>
      </Card>

      <Card className={`col-span-full gap-1 py-4 xl:col-span-2 ${cardSurface}`}>
        <CardHeader className="flex items-center justify-between">
          <CardTitle>{t("extra")}</CardTitle>
          <Calendar1Icon className={iconClass} />
        </CardHeader>
        <CardContent className="space-y-2 pt-2">
          <div className="flex items-center justify-between gap-4">
            <span className="text-muted-foreground">{t("firstDebt")}</span>
            <span className="font-medium tabular-nums">{formatDateUz(firstDebtDate)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-muted-foreground">{t("daysSinceFirstDebt")}</span>
            <span className="font-medium tabular-nums">
              {daysSinceFirstDebt} {tCommon("days")}
            </span>
          </div>
        </CardContent>
      </Card>

      {dashboardStyle ? (
        <>
          <Card className={`gap-1 py-4 xl:gap-2 ${cardSurface}`}>
            <CardHeader className="flex items-center justify-between !py-0 md:pb-3 xl:!pb-4">
              <CardTitle className="text-sm font-medium">{t("remaining")}</CardTitle>
              <Banknote className={iconClass} />
            </CardHeader>
            <CardContent>
              <div className={`${amountClass} break-words`}>{money(stats.remaining)}</div>
            </CardContent>
          </Card>

          <Card className={`gap-1 py-4 xl:gap-2 ${cardSurface}`}>
            <CardHeader className="flex items-center justify-between !py-0 md:pb-3 xl:!pb-4">
              <CardTitle className="text-sm font-medium">{t("lastPayment")}</CardTitle>
              <HandCoinsIcon className={iconClass} />
            </CardHeader>
            <CardContent>
              {lastPayment ? (
                <>
                  <div className={`${amountClass} break-words`}>{money(lastPayment.amount)}</div>
                  <div className="text-muted-foreground text-xs tabular-nums">{formatDateUz(lastPayment.date)}</div>
                </>
              ) : (
                <div className="text-muted-foreground text-lg">{t("noPayments")}</div>
              )}
            </CardContent>
          </Card>

          <Card className={`gap-1 py-4 xl:gap-2 ${cardSurface}`}>
            <CardHeader className="flex items-center justify-between !py-0 md:pb-3 xl:!pb-4">
              <CardTitle className="text-sm font-medium">{t("nextDue")}</CardTitle>
              <CalendarClock className={iconClass} />
            </CardHeader>
            <CardContent>
              {nextDueDate ? (
                <div className={`${amountClass} break-words`}>{formatDateUz(nextDueDate)}</div>
              ) : (
                <div className="text-muted-foreground text-lg">{t("noDue")}</div>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <>
          <Card className={`gap-1 py-4 xl:gap-2 ${cardSurface}`}>
            <CardHeader className="flex items-center justify-between !py-0 md:pb-3 xl:!pb-4">
              <CardTitle className="text-sm font-medium">{t("totalDebt")}</CardTitle>
              <BadgeDollarSign className={iconClass} />
            </CardHeader>
            <CardContent>
              <div className={`${amountClass} break-words`}>{money(stats.totalDebtAdded || 0)}</div>
            </CardContent>
          </Card>

          <Card className={`gap-1 py-4 xl:gap-2 ${cardSurface}`}>
            <CardHeader className="flex items-center justify-between !py-0 md:pb-3 xl:!pb-4">
              <CardTitle className="text-sm font-medium">{t("totalPaid")}</CardTitle>
              <HandCoinsIcon className={iconClass} />
            </CardHeader>
            <CardContent>
              <div className={`${amountClass} break-words ${dashboardStyle ? "" : "text-green-600"}`}>
                {money(stats.totalPaid)}
              </div>
            </CardContent>
          </Card>

          <Card className={`gap-1 py-4 xl:gap-2 ${cardSurface}`}>
            <CardHeader className="flex items-center justify-between !py-0 md:pb-3 xl:!pb-4">
              <CardTitle className="text-sm font-medium">{t("remaining")}</CardTitle>
              <Banknote className={iconClass} />
            </CardHeader>
            <CardContent>
              <div className={`${amountClass} break-words ${dashboardStyle ? "" : "text-red-600"}`}>
                {money(stats.remaining)}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      <Card className={`col-span-full gap-1 py-4 md:col-span-1 ${cardSurface}`}>
        <CardHeader className="flex items-center justify-between">
          <CardTitle>{t("rating")}</CardTitle>
          <ChartNoAxesCombined className={iconClass} />
        </CardHeader>
        <CardContent className="space-y-1 pt-2">
          <div className={`text-xl font-semibold ${rating.color}`}>{tRating(ratingLabelKey)}</div>
          <div className="text-muted-foreground text-xs tabular-nums">{t("avgDays", { score: rating.score })}</div>
        </CardContent>
      </Card>
    </div>
  );
}
