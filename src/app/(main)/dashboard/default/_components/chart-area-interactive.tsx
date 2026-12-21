"use client";

import * as React from "react";

import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";
import { useLocale, useTranslations } from "next-intl";

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

export const description = "An interactive area chart";

interface ChartAreaInteractiveProps {
  chartData: Array<{
    date: string;
    cash: number;
    card: number;
    click: number;
  }>;
}

export function ChartAreaInteractive({ chartData }: ChartAreaInteractiveProps) {
  const t = useTranslations("home");
  const tPayment = useTranslations("payment");
  const locale = useLocale();
  const isMobile = useIsMobile();
  const router = useRouter();
  const [timeRange, setTimeRange] = React.useState("90d");

  const chartConfig = React.useMemo(
    () =>
      ({
        visitors: {
          label: t("payments"),
        },
        cash: {
          label: tPayment("cash"),
          color: "var(--chart-1)",
        },
        card: {
          label: tPayment("card"),
          color: "var(--chart-2)",
        },
        click: {
          label: tPayment("click"),
          color: "var(--chart-3)",
        },
      }) satisfies ChartConfig,
    [t, tPayment],
  );

  const dateLocale = locale === "ru" ? "ru-RU" : "uz-UZ";

  React.useEffect(() => {
    if (isMobile) {
      setTimeRange("7d");
    }
  }, [isMobile]);

  const filteredData = React.useMemo(() => {
    const now = new Date();
    let daysToSubtract = 90;
    if (timeRange === "30d") {
      daysToSubtract = 30;
    } else if (timeRange === "7d") {
      daysToSubtract = 7;
    }
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - daysToSubtract);

    return (chartData ?? []).filter((item) => {
      const date = new Date(item.date);
      return date >= startDate;
    });
  }, [chartData, timeRange]);

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle>{t("paymentMethods")}</CardTitle>
        <CardDescription>
          <span className="hidden @[540px]/card:block">{t("last3MonthsStats")}</span>
          <span className="@[540px]/card:hidden">{t("last3MonthsShort")}</span>
        </CardDescription>
        <CardAction>
          <ToggleGroup
            type="single"
            value={timeRange}
            onValueChange={setTimeRange}
            variant="outline"
            className="hidden *:data-[slot=toggle-group-item]:!px-4 @[767px]/card:flex"
          >
            <ToggleGroupItem value="90d">{t("last3Months")}</ToggleGroupItem>
            <ToggleGroupItem value="30d">{t("last30Days")}</ToggleGroupItem>
            <ToggleGroupItem value="7d">{t("last7Days")}</ToggleGroupItem>
          </ToggleGroup>
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger
              className="flex w-40 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate @[767px]/card:hidden"
              size="sm"
              aria-label={t("chartRange")}
            >
              <SelectValue placeholder={t("last3Months")} />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="90d" className="rounded-lg">
                {t("last3Months")}
              </SelectItem>
              <SelectItem value="30d" className="rounded-lg">
                {t("last30Days")}
              </SelectItem>
              <SelectItem value="7d" className="rounded-lg">
                {t("last7Days")}
              </SelectItem>
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3 px-2 pt-4 sm:px-6 sm:pt-4">
        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={() => router.push("/dashboard/reports")}>
            {t("viewAll")} <ArrowRight className="ml-2 size-4" />
          </Button>
        </div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[280px] w-full">
          <AreaChart data={filteredData}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={32}
              tickFormatter={(value) => {
                const date = new Date(value);
                return date.toLocaleDateString(dateLocale, {
                  month: "short",
                  day: "numeric",
                });
              }}
            />
            {/* No `defaultIndex`: recharts reads `state.tooltipTicks.length` on mount when it is set, and
                tooltipTicks is undefined while the chart has no measured size, which crashes the page. */}
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(value) => {
                    return new Date(value).toLocaleDateString(dateLocale, {
                      month: "short",
                      day: "numeric",
                    });
                  }}
                  indicator="dot"
                />
              }
            />
            <Area
              dataKey="cash"
              type="natural"
              fill="var(--color-cash)"
              fillOpacity={0.12}
              stroke="var(--color-cash)"
              stackId="a"
            />
            <Area
              dataKey="card"
              type="natural"
              fill="var(--color-card)"
              fillOpacity={0.06}
              stroke="var(--color-card)"
              stackId="a"
            />
            <Area
              dataKey="click"
              type="natural"
              fill="var(--color-click)"
              fillOpacity={0.06}
              stroke="var(--color-click)"
              stackId="a"
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
