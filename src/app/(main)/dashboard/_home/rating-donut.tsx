"use client";

import { Cell, Pie, PieChart } from "recharts";
import { useTranslations } from "next-intl";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";

import { countRatings } from "./rating-counts";

const COLORS = {
  high: "var(--color-green-600)",
  medium: "var(--color-amber-500)",
  critical: "var(--color-red-600)",
} as const;

/**
 * Payment-rating split of the debtors already loaded on the dashboard.
 * No extra queries: ratings are computed per row by the debtor list itself.
 */
export function RatingDonut({ ratings, total }: { ratings: Array<string | undefined>; total: number }) {
  const t = useTranslations("home");
  const counts = countRatings(ratings);
  const shown = counts.high + counts.medium + counts.critical;
  const data = (["high", "medium", "critical"] as const).map((key) => ({ key, value: counts[key] }));
  const chartConfig = {
    high: { label: t("ratingHigh"), color: COLORS.high },
    medium: { label: t("ratingMedium"), color: COLORS.medium },
    critical: { label: t("ratingCritical"), color: COLORS.critical },
  } satisfies ChartConfig;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("ratingTitle")}</CardTitle>
        <CardDescription>
          {shown < total ? t("ratingPartial", { shown, total }) : t("ratingAll", { total })}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex items-center gap-6">
        <ChartContainer config={chartConfig} className="aspect-square h-36">
          <PieChart>
            <Pie
              data={shown ? data : [{ key: "none", value: 1 }]}
              dataKey="value"
              nameKey="key"
              innerRadius={44}
              outerRadius={64}
              strokeWidth={0}
            >
              {shown ? data.map((d) => <Cell key={d.key} fill={COLORS[d.key]} />) : <Cell fill="var(--muted)" />}
            </Pie>
          </PieChart>
        </ChartContainer>
        <ul className="space-y-2 text-sm">
          {data.map((d) => (
            <li key={d.key} className="flex items-center gap-2">
              <span className="size-2.5 rounded-full" style={{ background: COLORS[d.key] }} aria-hidden="true" />
              <span className="text-muted-foreground">{chartConfig[d.key].label}</span>
              <span className="ml-auto font-semibold tabular-nums">{d.value}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
