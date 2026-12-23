import { formatMoney, type CurrencyCode } from "@/lib/shop-locale";
import { getTranslations } from "next-intl/server";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { cn } from "@/lib/utils";
import type { DebtPeriodComparison } from "@/lib/services/debtor-report.service";

type Props = {
  period: DebtPeriodComparison;
  weekly: DebtPeriodComparison;
  currency: CurrencyCode;
};

/** Green when the change is the good direction for that figure, red when not, grey when flat. */
function Delta({ value, good, unit = "%" }: { value: number; good: "down" | "up"; unit?: "%" | "pp" }) {
  const up = value > 0;
  const flat = value === 0;
  const isGood = flat ? null : up === (good === "up");
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 font-medium tabular-nums",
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

function Stat({
  label,
  value,
  hint,
  title,
  children,
}: {
  label: React.ReactNode;
  value: string;
  hint?: string;
  title?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="md:bg-card px-4 py-3 md:rounded-xl md:border" title={title}>
      <div className="text-muted-foreground flex items-baseline justify-between gap-2 text-sm">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
      <div className="text-muted-foreground mt-1 flex min-h-4 flex-wrap items-center gap-1.5 text-xs">
        {children}
        {hint ? <span>{hint}</span> : null}
      </div>
    </div>
  );
}

export async function DebtOverviewSection({ period, weekly, currency }: Props) {
  const t = await getTranslations("reports.overview");
  const money = (n: number) => formatMoney(n, currency);
  const { current } = period;

  return (
    <section className="bg-card grid divide-y rounded-xl border md:grid-cols-3 md:gap-3 md:divide-y-0 md:rounded-none md:border-0 md:bg-transparent">
      <Stat
        label={t("closingDebt")}
        value={money(current.closing)}
        title={t("openingLine", { amount: money(current.opening) })}
        hint={period.closingChange !== null ? t("vsPrevious") : t("noPrevious")}
      >
        {period.closingChange !== null && <Delta value={period.closingChange} good="down" />}
      </Stat>
      <Stat
        label={t("efficiency")}
        value={current.efficiency === null ? "—" : `${current.efficiency}%`}
        title={t("efficiencyHint")}
        hint={period.efficiencyDelta !== null ? t("vsPrevious") : t("noPrevious")}
      >
        {period.efficiencyDelta !== null && <Delta value={period.efficiencyDelta} good="up" unit="pp" />}
      </Stat>
      <Stat
        label={t("weeklyTitle")}
        value={money(weekly.current.closing)}
        hint={t("weeklyBefore", { amount: money(weekly.previous.closing) })}
      />
    </section>
  );
}
