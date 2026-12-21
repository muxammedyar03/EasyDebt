import { getTranslations } from "next-intl/server";
import { ArrowDownRight, ArrowUpRight, CalendarRange, Gauge, HandCoins, Minus, Scale } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { DebtPeriodComparison } from "@/lib/services/debtor-report.service";

type Props = {
  period: DebtPeriodComparison;
  weekly: DebtPeriodComparison;
};

/** Green when the change is the good direction for that figure, red when not, grey when flat. */
function Delta({
  value,
  good,
  unit = "%",
  label,
}: {
  value: number | null;
  good: "down" | "up";
  unit?: "%" | "pp";
  label: string;
}) {
  if (value === null) return <span className="text-muted-foreground text-xs">{label}</span>;
  const up = value > 0;
  const flat = value === 0;
  const isGood = flat ? null : up === (good === "up");
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-medium tabular-nums",
        isGood === null ? "text-muted-foreground" : isGood ? "text-green-600" : "text-red-600",
      )}
    >
      <Icon className="size-3.5" />
      {up ? "+" : ""}
      {value}
      {unit === "pp" ? " pp" : "%"}
    </span>
  );
}

export async function DebtOverviewSection({ period, weekly }: Props) {
  const t = await getTranslations("reports.overview");
  const tCommon = await getTranslations("common");
  const money = (n: number) => `${n.toLocaleString()} ${tCommon("som")}`;
  const { current } = period;
  const vs = t("vsPrevious");
  const noPrev = t("noPrevious");

  const weeklyLine = (value: number | null, key: "weeklyDebts" | "weeklyPayments") => {
    if (value === null) return null;
    if (value === 0) return t(`${key}Same`);
    return t(key, { percent: Math.abs(value), direction: value > 0 ? "up" : "down" });
  };
  const weeklyLines = [
    weeklyLine(weekly.debtsAddedChange, "weeklyDebts"),
    weeklyLine(weekly.paymentsChange, "weeklyPayments"),
  ].filter((line): line is string => Boolean(line));

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{t("title")}</h2>
          <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
            <CalendarRange className="size-4" />
            {current.from === current.to ? current.from : `${current.from} – ${current.to}`}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="gap-2 py-4">
          <CardHeader className="gap-1">
            <CardDescription className="flex items-center gap-2">
              <Scale className="size-4" />
              {t("closingDebt")}
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">{money(current.closing)}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="text-muted-foreground text-xs">{t("openingLine", { amount: money(current.opening) })}</p>
            <Delta value={period.closingChange} good="down" label={noPrev} />{" "}
            <span className="text-muted-foreground text-xs">{period.closingChange !== null ? vs : ""}</span>
          </CardContent>
        </Card>

        <Card className="gap-2 py-4">
          <CardHeader className="gap-1">
            <CardDescription className="flex items-center gap-2">
              <ArrowUpRight className="size-4" />
              {t("debtsAdded")}
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">{money(current.debtsAdded)}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="text-muted-foreground text-xs">{t("entries", { count: current.debtsCount })}</p>
            <Delta value={period.debtsAddedChange} good="down" label={noPrev} />{" "}
            <span className="text-muted-foreground text-xs">{period.debtsAddedChange !== null ? vs : ""}</span>
          </CardContent>
        </Card>

        <Card className="gap-2 py-4">
          <CardHeader className="gap-1">
            <CardDescription className="flex items-center gap-2">
              <HandCoins className="size-4" />
              {t("paymentsReceived")}
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">{money(current.paymentsReceived)}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="text-muted-foreground text-xs">{t("entries", { count: current.paymentsCount })}</p>
            <Delta value={period.paymentsChange} good="up" label={noPrev} />{" "}
            <span className="text-muted-foreground text-xs">{period.paymentsChange !== null ? vs : ""}</span>
          </CardContent>
        </Card>

        <Card className="gap-2 py-4">
          <CardHeader className="gap-1">
            <CardDescription className="flex items-center gap-2">
              <Gauge className="size-4" />
              {t("efficiency")}
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {current.efficiency === null ? "—" : `${current.efficiency}%`}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="text-muted-foreground text-xs">{t("efficiencyHint")}</p>
            <Delta value={period.efficiencyDelta} good="up" unit="pp" label={noPrev} />{" "}
            <span className="text-muted-foreground text-xs">{period.efficiencyDelta !== null ? vs : ""}</span>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-muted/30 gap-2 py-4">
        <CardHeader className="gap-1">
          <CardTitle className="text-base">{t("weeklyTitle")}</CardTitle>
          <CardDescription>
            {weekly.current.from} – {weekly.current.to}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          {weeklyLines.length === 0 ? (
            <p className="text-muted-foreground">{t("weeklyNoData")}</p>
          ) : (
            weeklyLines.map((line) => <p key={line}>{line}</p>)
          )}
          <p className="text-muted-foreground">
            {t("weeklyClosing", { now: money(weekly.current.closing), before: money(weekly.previous.closing) })}
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
