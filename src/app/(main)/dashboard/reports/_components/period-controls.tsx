"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { companyDay } from "@/lib/company-report-date";
import { reportPeriod, type ReportRange } from "@/lib/report-query";

/** Range switch and previous/next period. Sits under the page header and moves the period in the URL. */
export function PeriodControls({ date, range, timeZone }: { date: string; range: ReportRange; timeZone: string }) {
  const t = useTranslations("reports");
  const common = useTranslations("common");
  const locale = useLocale();
  const dateLocale = locale === "ru" ? "ru-RU" : "uz-UZ";
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const today = companyDay(new Date(), timeZone).toISOString().slice(0, 10);
  const period = reportPeriod({ date, range }, timeZone);
  const labelDate = (value: string) =>
    new Date(`${value}T00:00:00Z`).toLocaleDateString(dateLocale, { timeZone: "UTC" });
  const dateText =
    period.from === period.to ? labelDate(period.from) : `${labelDate(period.from)} — ${labelDate(period.to)}`;
  const canGoNext = period.to < today;

  const go = (target: { date: string; range: ReportRange }) => {
    const next = new URLSearchParams({
      date: target.date,
      range: target.range,
      paymentsPage: "1",
      debtsPage: "1",
    });
    startTransition(() => router.replace(`/dashboard/reports?${next}`, { scroll: false }));
  };
  const onStep = (direction: number) => {
    const current = new Date(`${date}T00:00:00Z`);
    if (range === "month") current.setUTCMonth(current.getUTCMonth() + direction, 1);
    else current.setUTCDate(current.getUTCDate() + direction * (range === "week" ? 7 : 1));
    go({ date: current.toISOString().slice(0, 10), range });
  };

  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-center">
      <div className="bg-card border-border flex gap-2 rounded-xl border p-2">
        <Button
          variant={range === "daily" ? "default" : "outline"}
          onClick={() => go({ date, range: "daily" })}
          className="flex-1"
        >
          {t("daily")}
        </Button>
        <Button
          variant={range === "week" ? "default" : "outline"}
          onClick={() => go({ date, range: "week" })}
          className="flex-1"
        >
          {t("weekly")}
        </Button>
        <Button
          variant={range === "month" ? "default" : "outline"}
          onClick={() => go({ date, range: "month" })}
          className="flex-1"
        >
          {t("monthly")}
        </Button>
      </div>

      <div className="bg-card border-border flex flex-wrap items-center gap-2 rounded-xl border p-2">
        <Button variant="outline" size="icon" aria-label={common("previous")} onClick={() => onStep(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <div className="flex flex-1 items-center justify-center gap-2 text-center font-medium">
          {dateText}
          {pending && <Spinner className="size-4" />}
        </div>

        <Button
          variant="outline"
          size="icon"
          aria-label={common("next")}
          onClick={() => onStep(1)}
          disabled={!canGoNext}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
