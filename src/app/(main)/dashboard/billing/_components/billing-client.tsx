"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { BillingOverview } from "@/lib/billing/billing-overview";
import { BILLING_PERIODS, PLAN_IDS, PLANS, planPrice, type BillingMonths, type PlanId } from "@/lib/billing/plans";
import { formatMoney, parseCurrency } from "@/lib/shop-locale";
import { cn } from "@/lib/utils";

type BillingClientProps = {
  overview: BillingOverview;
  canPay: boolean;
  paymentsAvailable: boolean;
};

const STATUS_VARIANT = {
  legacy: "secondary",
  trial: "secondary",
  active: "default",
  grace: "destructive",
  expired: "destructive",
} as const;

export function BillingClient({ overview, canPay, paymentsAvailable }: BillingClientProps) {
  const t = useTranslations("billing");
  const locale = useLocale();
  const router = useRouter();
  const dateLocale = locale === "ru" ? "ru-RU" : "uz-UZ";
  const { state, currency, usage, invoices } = overview;
  const isLegacy = state.kind === "legacy";

  const [plan, setPlan] = React.useState<PlanId>((state.plan as PlanId | null) ?? "business");
  const [months, setMonths] = React.useState<BillingMonths>(1);
  const [pending, setPending] = React.useState(false);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(dateLocale, { day: "numeric", month: "long", year: "numeric" });
  const limitText = (limit: number | null) => (limit === null ? t("unlimited") : limit.toLocaleString("ru-RU"));

  const pay = async () => {
    setPending(true);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, months }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const key = ["paymentsUnavailable", "legacyShop"].includes(data.error) ? data.error : "serverError";
        toast.error(t(`errors.${key}`));
        return;
      }
      window.location.assign(data.redirectUrl);
    } catch {
      toast.error(t("errors.serverError"));
    } finally {
      setPending(false);
      router.refresh();
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardDescription>{t("currentPlan")}</CardDescription>
          <CardTitle className="flex flex-wrap items-center gap-2 text-2xl">
            {state.plan ? t(`plans.${state.plan}`) : t("status.legacy")}
            <Badge variant={STATUS_VARIANT[state.kind]}>{t(`status.${state.kind}`)}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {isLegacy ? (
            <p className="text-muted-foreground">{t("legacyText")}</p>
          ) : (
            <>
              {state.endsAt ? (
                <p>
                  {t("endsOn", { date: formatDate(state.endsAt) })}
                  {state.daysLeft !== null && state.kind !== "expired" ? (
                    <span className="text-muted-foreground"> · {t("daysLeft", { days: state.daysLeft })}</span>
                  ) : null}
                </p>
              ) : null}
              <div className="text-muted-foreground flex flex-wrap gap-x-6 gap-y-1">
                <span>{t("usersUsage", { used: usage.users, limit: limitText(state.limits.maxUsers) })}</span>
                <span>{t("debtorsUsage", { used: usage.debtors, limit: limitText(state.limits.maxDebtors) })}</span>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {!isLegacy && canPay ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("choosePlan")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 md:grid-cols-3">
              {PLAN_IDS.map((id) => {
                const p = PLANS[id];
                const selected = id === plan;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPlan(id)}
                    aria-pressed={selected}
                    className={cn(
                      "rounded-xl border p-4 text-left transition-colors",
                      selected ? "border-primary ring-primary ring-1" : "hover:bg-muted/50",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{t(`plans.${id}`)}</span>
                      {state.plan === id && state.kind === "active" ? (
                        <Badge variant="outline">{t("current")}</Badge>
                      ) : null}
                    </div>
                    <p className="mt-2 text-xl font-semibold">
                      {formatMoney(p.monthlyPrice[parseCurrency(currency)], currency)}
                      <span className="text-muted-foreground text-sm font-normal"> {t("perMonth")}</span>
                    </p>
                    <ul className="text-muted-foreground mt-3 space-y-1 text-sm">
                      <li className="flex gap-2">
                        <Check className="text-primary mt-0.5 size-4 shrink-0" />
                        {p.limits.maxUsers === null ? t("unlimitedUsers") : t("users", { count: p.limits.maxUsers })}
                      </li>
                      <li className="flex gap-2">
                        <Check className="text-primary mt-0.5 size-4 shrink-0" />
                        {p.limits.maxDebtors === null
                          ? t("unlimitedDebtors")
                          : t("debtors", { count: p.limits.maxDebtors.toLocaleString("ru-RU") })}
                      </li>
                    </ul>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">{t("period")}</p>
              <div className="flex flex-wrap gap-2">
                {BILLING_PERIODS.map((period) => (
                  <Button
                    key={period.months}
                    type="button"
                    variant={months === period.months ? "default" : "outline"}
                    size="sm"
                    onClick={() => setMonths(period.months)}
                    aria-pressed={months === period.months}
                  >
                    {t("months", { count: period.months })}
                    {period.chargedMonths < period.months ? (
                      <span className="ml-1 text-xs opacity-80">({t("yearlyDiscount")})</span>
                    ) : null}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-lg font-semibold">
                {t("total", { amount: formatMoney(planPrice(plan, months, currency), currency) })}
              </p>
              <Button onClick={pay} disabled={pending || !paymentsAvailable}>
                {pending ? t("paying") : t("pay")}
              </Button>
            </div>
            {!paymentsAvailable ? (
              <p className="text-muted-foreground text-sm">{t("errors.paymentsUnavailable")}</p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t("history")}</CardTitle>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("noInvoices")}</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("date")}</TableHead>
                    <TableHead>{t("plan")}</TableHead>
                    <TableHead>{t("period")}</TableHead>
                    <TableHead>{t("amount")}</TableHead>
                    <TableHead>{t("statusColumn")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell>{formatDate(inv.paid_at ?? inv.created_at)}</TableCell>
                      <TableCell>{PLAN_IDS.includes(inv.plan as PlanId) ? t(`plans.${inv.plan}`) : inv.plan}</TableCell>
                      <TableCell>{t("months", { count: inv.months })}</TableCell>
                      <TableCell>{formatMoney(inv.amount, parseCurrency(inv.currency))}</TableCell>
                      <TableCell>
                        <Badge variant={inv.status === "PAID" ? "default" : "outline"}>
                          {t(`invoiceStatus.${inv.status}`)}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
