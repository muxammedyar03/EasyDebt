"use client";

import * as React from "react";
import { ArrowDownAZ, ListFilter, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatAmountInput } from "@/lib/format";
import { LAST_PAYMENT_OPTIONS, OVERDUE_BUCKETS, QUICK_FILTERS, SORT_KEYS } from "@/lib/debtors/list-params";

const ANY = "any";

type Props = {
  searchParams: URLSearchParams | { get(name: string): string | null } | null;
  onChange: (updates: Record<string, string | null>) => void;
};

const FILTER_KEYS = ["minDebt", "maxDebt", "bucket", "lastPayment", "phone", "quick"] as const;

export function DebtorsAdvancedFilters({ searchParams, onChange }: Props) {
  const t = useTranslations("debtorFilters");
  const get = (key: string) => searchParams?.get(key) ?? "";
  const quick = get("quick");
  const activeCount = FILTER_KEYS.filter((key) => get(key)).length;

  const [minDebt, setMinDebt] = React.useState(get("minDebt"));
  const [maxDebt, setMaxDebt] = React.useState(get("maxDebt"));
  const minUrl = get("minDebt");
  const maxUrl = get("maxDebt");
  React.useEffect(() => setMinDebt(minUrl), [minUrl]);
  React.useEffect(() => setMaxDebt(maxUrl), [maxUrl]);

  const applyRange = () => {
    const clean = (v: string) => v.replace(/\s/g, "");
    onChange({ minDebt: clean(minDebt) || null, maxDebt: clean(maxDebt) || null });
  };

  const selectValue = (key: string) => get(key) || ANY;
  const pick = (key: string) => (value: string) => onChange({ [key]: value === ANY ? null : value });

  return (
    <div className="flex flex-wrap items-center gap-2">
      {QUICK_FILTERS.map((key) => (
        <Button
          key={key}
          type="button"
          size="sm"
          variant={quick === key ? "default" : "outline"}
          className="h-8 rounded-full"
          onClick={() => onChange({ quick: quick === key ? null : key })}
        >
          {t(`quick.${key}`)}
        </Button>
      ))}

      <Popover>
        <PopoverTrigger asChild>
          <Button type="button" size="sm" variant="outline" className="h-8">
            <ListFilter className="size-4" />
            {t("title")}
            {activeCount > 0 && (
              <Badge variant="secondary" className="ml-1 px-1.5">
                {activeCount}
              </Badge>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(92vw,360px)] space-y-4">
          <div className="grid gap-2">
            <Label>{t("amountRange")}</Label>
            <div className="flex items-center gap-2">
              <Input
                inputMode="decimal"
                placeholder={t("from")}
                value={minDebt}
                onChange={(e) => setMinDebt(formatAmountInput(e.target.value))}
                onBlur={applyRange}
                onKeyDown={(e) => e.key === "Enter" && applyRange()}
              />
              <span className="text-muted-foreground">–</span>
              <Input
                inputMode="decimal"
                placeholder={t("to")}
                value={maxDebt}
                onChange={(e) => setMaxDebt(formatAmountInput(e.target.value))}
                onBlur={applyRange}
                onKeyDown={(e) => e.key === "Enter" && applyRange()}
              />
            </div>
          </div>

          <div className="grid gap-2">
            <Label>{t("overdueDays")}</Label>
            <Select value={selectValue("bucket")} onValueChange={pick("bucket")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY}>{t("any")}</SelectItem>
                {OVERDUE_BUCKETS.map((b) => (
                  <SelectItem key={b} value={b}>
                    {t(`bucket.${b}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label>{t("lastPayment")}</Label>
            <Select value={selectValue("lastPayment")} onValueChange={pick("lastPayment")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY}>{t("any")}</SelectItem>
                {LAST_PAYMENT_OPTIONS.map((o) => (
                  <SelectItem key={o} value={o}>
                    {t(`paid.${o}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label>{t("contact")}</Label>
            <Select value={selectValue("phone")} onValueChange={pick("phone")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY}>{t("any")}</SelectItem>
                <SelectItem value="yes">{t("phoneYes")}</SelectItem>
                <SelectItem value="no">{t("phoneNo")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {activeCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => onChange(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])))}
            >
              <X className="size-4" /> {t("reset")}
            </Button>
          )}
        </PopoverContent>
      </Popover>

      <div className="ml-auto flex items-center gap-2">
        <ArrowDownAZ className="text-muted-foreground size-4" />
        <Select value={get("sortBy") || "created_at"} onValueChange={(v) => onChange({ sortBy: v })}>
          <SelectTrigger className="h-8 w-[170px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_KEYS.map((k) => (
              <SelectItem key={k} value={k}>
                {t(`sort.${k}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={get("sortOrder") === "asc" ? "asc" : "desc"} onValueChange={(v) => onChange({ sortOrder: v })}>
          <SelectTrigger className="h-8 w-[110px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="asc">{t("asc")}</SelectItem>
            <SelectItem value="desc">{t("desc")}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
