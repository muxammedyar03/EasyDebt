"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, CalendarDays, Check, SlidersHorizontal, TrendingDown, TrendingUp, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatAmountInput } from "@/lib/format";
import { cn } from "@/lib/utils";
import { LAST_PAYMENT_OPTIONS, OVERDUE_BUCKETS, QUICK_FILTERS, SORT_KEYS } from "@/lib/debtors/list-params";

type ParamsReader = { get(name: string): string | null } | null;
type Props = {
  searchParams: ParamsReader;
  knownTags: string[];
  onChange: (updates: Record<string, string | null>) => void;
};

const ADVANCED_KEYS = [
  "minDebt",
  "maxDebt",
  "bucket",
  "overdueFrom",
  "overdueTo",
  "lastPayment",
  "paidFrom",
  "paidTo",
  "phone",
  "rating",
  "tag",
] as const;
const RATING_OPTIONS = [
  { value: "high", key: "good" },
  { value: "medium", key: "average" },
  { value: "critical", key: "bad" },
] as const;

const digitsOnly = (v: string) => v.replace(/\D/g, "").slice(0, 4);
const QUICK_ICONS = { week: CalendarDays, big: TrendingUp, small: TrendingDown } as const;

/** One choice out of several, shown as pills. Clicking the selected pill clears it. */
function PillGroup({
  options,
  value,
  onChange,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(selected ? "" : option.value)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors",
              selected
                ? "border-primary bg-primary/10 text-primary font-medium"
                : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {selected && <Check className="size-3.5" />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** "from – to" whole-day inputs, used next to the preset pills. */
function DaysRange({
  label,
  from,
  to,
  onFrom,
  onTo,
  fromPlaceholder,
  toPlaceholder,
  unit,
}: {
  label: string;
  from: string;
  to: string;
  onFrom: (v: string) => void;
  onTo: (v: string) => void;
  fromPlaceholder: string;
  toPlaceholder: string;
  unit: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-muted-foreground text-xs">{label}</p>
      <div className="grid grid-cols-2 gap-3">
        {[
          { value: from, set: onFrom, placeholder: fromPlaceholder },
          { value: to, set: onTo, placeholder: toPlaceholder },
        ].map((field) => (
          <div key={field.placeholder} className="relative">
            <Input
              inputMode="numeric"
              placeholder={field.placeholder}
              value={field.value}
              onChange={(e) => field.set(digitsOnly(e.target.value))}
              className="h-10 pr-12"
            />
            <span className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs">
              {unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-medium">{title}</h3>
      {children}
    </section>
  );
}

export function DebtorsAdvancedFilters({ searchParams, knownTags, onChange }: Props) {
  const t = useTranslations("debtorFilters");
  const tRating = useTranslations("rating");
  const get = React.useCallback((key: string) => searchParams?.get(key) ?? "", [searchParams]);

  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<Record<string, string>>({});
  const openSheet = () => {
    setDraft(Object.fromEntries(ADVANCED_KEYS.map((key) => [key, get(key)])));
    setOpen(true);
  };
  const setDraftValue = (key: string, value: string) => setDraft((prev) => ({ ...prev, [key]: value }));

  const apply = () => {
    const clean = (v: string | undefined) => (v ?? "").replace(/\s/g, "") || null;
    onChange({
      minDebt: clean(draft.minDebt),
      maxDebt: clean(draft.maxDebt),
      bucket: draft.bucket || null,
      overdueFrom: draft.overdueFrom || null,
      overdueTo: draft.overdueTo || null,
      lastPayment: draft.lastPayment || null,
      paidFrom: draft.paidFrom || null,
      paidTo: draft.paidTo || null,
      phone: draft.phone || null,
      rating: draft.rating || null,
      tag: draft.tag || null,
    });
    setOpen(false);
  };

  const quick = get("quick");
  const group = (...keys: string[]) => (keys.some((k) => get(k)) ? 1 : 0);
  const advancedCount =
    group("minDebt", "maxDebt") +
    group("bucket", "overdueFrom", "overdueTo") +
    group("lastPayment", "paidFrom", "paidTo") +
    group("phone") +
    group("rating") +
    group("tag");

  const sortBy = SORT_KEYS.find((k) => k === get("sortBy")) ?? "created_at";
  const sortOrder = get("sortOrder") === "asc" ? "asc" : "desc";

  const chips: { key: string; label: string; clear: Record<string, null> }[] = [];
  if (get("minDebt") || get("maxDebt")) {
    const range = `${get("minDebt") ? formatAmountInput(get("minDebt")) : "0"} – ${get("maxDebt") ? formatAmountInput(get("maxDebt")) : "∞"}`;
    chips.push({ key: "range", label: `${t("amountLabel")}: ${range}`, clear: { minDebt: null, maxDebt: null } });
  }
  const dayRange = (from: string, to: string) => (from && to ? `${from}–${to}` : from ? `${from}+` : `≤ ${to}`);
  if (get("bucket")) chips.push({ key: "bucket", label: t(`bucket.${get("bucket")}`), clear: { bucket: null } });
  if (get("overdueFrom") || get("overdueTo"))
    chips.push({
      key: "overdueDays",
      label: `${t("overdueDays")}: ${dayRange(get("overdueFrom"), get("overdueTo"))} ${t("daysUnit")}`,
      clear: { overdueFrom: null, overdueTo: null },
    });
  if (get("lastPayment"))
    chips.push({ key: "paid", label: t(`paid.${get("lastPayment")}`), clear: { lastPayment: null } });
  if (get("paidFrom") || get("paidTo"))
    chips.push({
      key: "paidDays",
      label: `${t("daysSincePayment")}: ${dayRange(get("paidFrom"), get("paidTo"))} ${t("daysUnit")}`,
      clear: { paidFrom: null, paidTo: null },
    });
  const ratingOption = RATING_OPTIONS.find((option) => option.value === get("rating"));
  if (ratingOption)
    chips.push({
      key: "rating",
      label: `${t("ratingLabel")}: ${tRating(ratingOption.key)}`,
      clear: { rating: null },
    });
  if (get("tag")) chips.push({ key: "tag", label: `#${get("tag")}`, clear: { tag: null } });
  if (get("phone"))
    chips.push({ key: "phone", label: get("phone") === "yes" ? t("phoneYes") : t("phoneNo"), clear: { phone: null } });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {/* Quick filters: one click, one at a time */}
        <div className="bg-muted/60 flex flex-wrap items-center gap-1 rounded-xl p-1">
          {QUICK_FILTERS.map((key) => {
            const Icon = QUICK_ICONS[key];
            const selected = quick === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange({ quick: selected ? null : key })}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm transition-colors",
                  selected
                    ? "bg-background text-foreground font-medium shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" />
                {t(`quick.${key}`)}
              </button>
            );
          })}
        </div>

        <Button type="button" variant="outline" size="sm" className="h-10 gap-2 rounded-xl" onClick={openSheet}>
          <SlidersHorizontal className="size-4" />
          {t("title")}
          {advancedCount > 0 && (
            <span className="bg-primary text-primary-foreground flex size-5 items-center justify-center rounded-full text-[11px] font-semibold">
              {advancedCount}
            </span>
          )}
        </Button>

        <div className="ml-auto flex items-center gap-1.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="h-10 gap-2 rounded-xl">
                <span className="text-muted-foreground">{t("sortBy")}:</span>
                <span className="font-medium">{t(`sort.${sortBy}`)}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuRadioGroup value={sortBy} onValueChange={(v) => onChange({ sortBy: v })}>
                {SORT_KEYS.map((key) => (
                  <DropdownMenuRadioItem key={key} value={key}>
                    {t(`sort.${key}`)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-10 rounded-xl"
            aria-label={sortOrder === "asc" ? t("asc") : t("desc")}
            title={sortOrder === "asc" ? t("asc") : t("desc")}
            onClick={() => onChange({ sortOrder: sortOrder === "asc" ? "desc" : "asc" })}
          >
            {sortOrder === "asc" ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
          </Button>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <span
              key={chip.key}
              className="bg-primary/10 text-primary inline-flex h-7 items-center gap-1 rounded-full pr-1 pl-3 text-xs font-medium"
            >
              {chip.label}
              <button
                type="button"
                aria-label={t("reset")}
                className="hover:bg-primary/20 flex size-5 items-center justify-center rounded-full"
                onClick={() => onChange(chip.clear)}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground text-xs underline-offset-4 hover:underline"
            onClick={() => onChange(Object.fromEntries(ADVANCED_KEYS.map((k) => [k, null])))}
          >
            {t("clearAll")}
          </button>
        </div>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b p-5">
            <SheetTitle>{t("title")}</SheetTitle>
            <SheetDescription>{t("description")}</SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-7 overflow-y-auto p-5">
            <Section title={t("amountRange")}>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  inputMode="decimal"
                  placeholder={t("from")}
                  value={draft.minDebt ?? ""}
                  onChange={(e) => setDraftValue("minDebt", formatAmountInput(e.target.value))}
                  className="h-10"
                />
                <Input
                  inputMode="decimal"
                  placeholder={t("to")}
                  value={draft.maxDebt ?? ""}
                  onChange={(e) => setDraftValue("maxDebt", formatAmountInput(e.target.value))}
                  className="h-10"
                />
              </div>
            </Section>

            <Section title={t("overdueDays")}>
              <PillGroup
                value={draft.bucket ?? ""}
                onChange={(v) => setDraft((prev) => ({ ...prev, bucket: v, overdueFrom: "", overdueTo: "" }))}
                options={OVERDUE_BUCKETS.map((b) => ({ value: b, label: t(`bucket.${b}`) }))}
              />
              <DaysRange
                label={t("customDays")}
                from={draft.overdueFrom ?? ""}
                to={draft.overdueTo ?? ""}
                onFrom={(v) => setDraft((prev) => ({ ...prev, overdueFrom: v, bucket: "" }))}
                onTo={(v) => setDraft((prev) => ({ ...prev, overdueTo: v, bucket: "" }))}
                fromPlaceholder={t("from")}
                toPlaceholder={t("to")}
                unit={t("daysUnit")}
              />
            </Section>

            <Section title={t("lastPayment")}>
              <PillGroup
                value={draft.lastPayment ?? ""}
                onChange={(v) => setDraft((prev) => ({ ...prev, lastPayment: v, paidFrom: "", paidTo: "" }))}
                options={LAST_PAYMENT_OPTIONS.map((o) => ({ value: o, label: t(`paid.${o}`) }))}
              />
              <DaysRange
                label={t("daysSincePaymentHint")}
                from={draft.paidFrom ?? ""}
                to={draft.paidTo ?? ""}
                onFrom={(v) => setDraft((prev) => ({ ...prev, paidFrom: v, lastPayment: "" }))}
                onTo={(v) => setDraft((prev) => ({ ...prev, paidTo: v, lastPayment: "" }))}
                fromPlaceholder={t("from")}
                toPlaceholder={t("to")}
                unit={t("daysUnit")}
              />
            </Section>

            <Section title={t("ratingLabel")}>
              <PillGroup
                value={draft.rating ?? ""}
                onChange={(v) => setDraftValue("rating", v)}
                options={RATING_OPTIONS.map((option) => ({ value: option.value, label: tRating(option.key) }))}
              />
            </Section>

            {knownTags.length > 0 && (
              <Section title={t("tagLabel")}>
                <PillGroup
                  value={draft.tag ?? ""}
                  onChange={(v) => setDraftValue("tag", v)}
                  options={knownTags.map((known) => ({ value: known, label: `#${known}` }))}
                />
              </Section>
            )}

            <Section title={t("contact")}>
              <PillGroup
                value={draft.phone ?? ""}
                onChange={(v) => setDraftValue("phone", v)}
                options={[
                  { value: "yes", label: t("phoneYes") },
                  { value: "no", label: t("phoneNo") },
                ]}
              />
            </Section>
          </div>

          <SheetFooter className="flex-row gap-2 border-t p-4">
            <Button type="button" variant="ghost" className="flex-1" onClick={() => setDraft({})}>
              {t("reset")}
            </Button>
            <Button type="button" className="flex-1" onClick={apply}>
              {t("apply")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
