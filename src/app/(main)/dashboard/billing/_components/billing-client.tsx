"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Check, ExternalLink } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { BillingOverview } from "@/lib/billing/billing-overview";
import {
  BILLING_PERIODS,
  isPlanActive,
  PLAN_IDS,
  planPrice,
  type BillingMonths,
  type Plan,
  type PlanId,
} from "@/lib/billing/plans";
import { formatMoney, parseCurrency, type CurrencyCode } from "@/lib/shop-locale";
import { cn } from "@/lib/utils";

type BillingClientProps = {
  overview: BillingOverview;
  canPay: boolean;
  paymentsAvailable: boolean;
  providerId: string | null;
  /** Currency the provider charges in, when it differs from the shop's (Stripe). */
  chargeCurrency: CurrencyCode | null;
};

const STATUS_VARIANT = {
  legacy: "secondary",
  trial: "secondary",
  active: "default",
  grace: "destructive",
  expired: "destructive",
} as const;

const KNOWN_ERRORS = [
  "paymentsUnavailable",
  "legacyShop",
  "planUnavailable",
  "alreadySubscribed",
  "mainShopOnly",
  "noRecurringSubscription",
  "requestPending",
] as const;

function PlanCard({
  plan,
  currency,
  selected,
  isCurrent,
  onSelect,
}: {
  plan: Plan;
  currency: CurrencyCode;
  selected: boolean;
  isCurrent: boolean;
  onSelect: () => void;
}) {
  const t = useTranslations("billing");
  const { limits } = plan;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "rounded-xl border p-4 text-left transition-colors",
        selected ? "border-primary ring-primary ring-1" : "hover:bg-muted/50",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">{t(`plans.${plan.id}`)}</span>
        {isCurrent ? <Badge variant="outline">{t("current")}</Badge> : null}
      </div>
      <p className="mt-2 text-xl font-semibold">
        {formatMoney(plan.monthlyPrice[currency], currency)}
        <span className="text-muted-foreground text-sm font-normal"> {t("perMonth")}</span>
      </p>
      <ul className="text-muted-foreground mt-3 space-y-1 text-sm">
        <li className="flex gap-2">
          <Check className="text-primary mt-0.5 size-4 shrink-0" />
          {limits.maxShops === null
            ? t("unlimitedShops")
            : limits.maxShops === 1
              ? t("oneShop")
              : t("shops", { count: limits.maxShops })}
        </li>
        <li className="flex gap-2">
          <Check className="text-primary mt-0.5 size-4 shrink-0" />
          {limits.maxUsers === null ? t("unlimitedUsers") : t("users", { count: limits.maxUsers })}
        </li>
        <li className="flex gap-2">
          <Check className="text-primary mt-0.5 size-4 shrink-0" />
          {limits.maxDebtors === null
            ? t("unlimitedDebtors")
            : t("debtors", { count: limits.maxDebtors.toLocaleString("ru-RU") })}
        </li>
      </ul>
    </button>
  );
}

export function BillingClient({ overview, canPay, paymentsAvailable, providerId, chargeCurrency }: BillingClientProps) {
  const t = useTranslations("billing");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const dateLocale = locale === "ru" ? "ru-RU" : "uz-UZ";
  const { state, currency, usage, invoices, plans, hasRecurring, isBranch } = overview;
  const isLegacy = state.kind === "legacy";
  // Stripe charges in its own currency (USD or EUR); other providers charge in the shop's currency.
  const priceCurrency: CurrencyCode = chargeCurrency ?? parseCurrency(currency);

  const purchasable = PLAN_IDS.filter((id) => isPlanActive(plans[id]) || id === state.plan);
  const [plan, setPlan] = React.useState<PlanId>(
    (state.plan as PlanId | null) ?? purchasable.find((id) => plans[id].highlighted) ?? purchasable[0] ?? "business",
  );
  const [months, setMonths] = React.useState<BillingMonths>(overview.billingMonths ?? 1);
  const [pending, setPending] = React.useState(false);

  React.useEffect(() => {
    const checkout = searchParams.get("checkout");
    const request = searchParams.get("request");
    if (checkout === "success") toast.success(t("checkoutSuccess"));
    if (checkout === "canceled") toast.info(t("checkoutCanceled"));
    if (request === "sent") toast.success(t("requestSent"));
    if (checkout || request) {
      router.replace("/dashboard/billing");
      // Stripe's webhook may land a moment after the owner comes back.
      if (checkout === "success") setTimeout(() => router.refresh(), 4000);
    }
  }, [searchParams, router, t]);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(dateLocale, { day: "numeric", month: "long", year: "numeric" });
  const limitText = (limit: number | null) => (limit === null ? t("unlimited") : limit.toLocaleString("ru-RU"));

  const showError = (data: { error?: string; limits?: string[] }) => {
    if (data.error === "overLimit") {
      const names = (data.limits ?? []).map((l) => t(`errors.limitNames.${l}`)).join(", ");
      toast.error(t("errors.overLimit", { limits: names }));
      return;
    }
    const key = (KNOWN_ERRORS as readonly string[]).includes(data.error ?? "") ? data.error! : "serverError";
    toast.error(t(`errors.${key}`));
  };

  const post = async (url: string, body?: unknown) => {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, data };
  };

  const pay = async () => {
    setPending(true);
    try {
      const { ok, data } = await post("/api/billing/checkout", { plan, months });
      if (!ok) return showError(data);
      window.location.assign(data.redirectUrl);
    } catch {
      toast.error(t("errors.serverError"));
    } finally {
      setPending(false);
    }
  };

  const changeSubscription = async (
    body: { action: "change"; plan: PlanId; months: number } | { action: "cancel" | "resume" },
  ) => {
    if (body.action === "cancel" && !window.confirm(t("cancelConfirm"))) return;
    setPending(true);
    try {
      const { ok, data } = await post("/api/billing/subscription", body);
      if (!ok) return showError(data);
      toast.success(t(body.action === "change" ? "changed" : body.action === "cancel" ? "canceled" : "resumed"));
      router.refresh();
    } catch {
      toast.error(t("errors.serverError"));
    } finally {
      setPending(false);
    }
  };

  const cancelRequest = async () => {
    if (!window.confirm(t("cancelRequestConfirm"))) return;
    setPending(true);
    try {
      const response = await fetch("/api/billing/request", { method: "DELETE" });
      if (!response.ok) return showError(await response.json().catch(() => ({})));
      toast.success(t("requestCanceled"));
      router.refresh();
    } catch {
      toast.error(t("errors.serverError"));
    } finally {
      setPending(false);
    }
  };

  const isManual = providerId === "manual";
  const request = overview.pendingRequest;

  const openPortal = async () => {
    setPending(true);
    try {
      const { ok, data } = await post("/api/billing/portal");
      if (!ok) return showError(data);
      window.location.assign(data.url);
    } catch {
      toast.error(t("errors.serverError"));
    } finally {
      setPending(false);
    }
  };

  const planPicker = (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        {purchasable.map((id) => (
          <PlanCard
            key={id}
            plan={plans[id]}
            currency={priceCurrency}
            selected={id === plan}
            isCurrent={state.plan === id && (state.kind === "active" || state.kind === "grace")}
            onSelect={() => setPlan(id)}
          />
        ))}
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
    </>
  );

  const total = formatMoney(planPrice(plan, months, priceCurrency, plans), priceCurrency);
  const samePlan = plan === state.plan && months === overview.billingMonths;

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
          {isBranch ? (
            <p className="text-muted-foreground">{t("branchNote", { name: overview.mainShopName })}</p>
          ) : null}
          {isLegacy ? (
            <p className="text-muted-foreground">{t("legacyText")}</p>
          ) : (
            <>
              {state.endsAt ? (
                <p>
                  {hasRecurring && state.cancelAtPeriodEnd
                    ? t("cancelsOn", { date: formatDate(state.endsAt) })
                    : hasRecurring
                      ? t("renewsOn", { date: formatDate(state.endsAt) })
                      : t("endsOn", { date: formatDate(state.endsAt) })}
                  {state.daysLeft !== null && state.kind !== "expired" ? (
                    <span className="text-muted-foreground"> · {t("daysLeft", { days: state.daysLeft })}</span>
                  ) : null}
                </p>
              ) : null}
              {hasRecurring && overview.billingMonths && !state.cancelAtPeriodEnd ? (
                <p className="text-muted-foreground">{t("autoRenew", { months: overview.billingMonths })}</p>
              ) : null}
            </>
          )}
          <div className="text-muted-foreground flex flex-wrap gap-x-6 gap-y-1">
            <span>{t("shopsUsage", { used: usage.shops, limit: limitText(state.limits.maxShops) })}</span>
            <span>{t("usersUsage", { used: usage.users, limit: limitText(state.limits.maxUsers) })}</span>
            <span>{t("debtorsUsage", { used: usage.debtors, limit: limitText(state.limits.maxDebtors) })}</span>
          </div>
        </CardContent>
      </Card>

      {!isLegacy && canPay && hasRecurring ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("manageTitle")}</CardTitle>
            <CardDescription>{t("upgradeNote")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {planPicker}
            <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-lg font-semibold">{t("total", { amount: total })}</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => changeSubscription({ action: "change", plan, months })}
                  disabled={pending || samePlan}
                >
                  {pending ? t("changing") : t("changePlan")}
                </Button>
                {state.cancelAtPeriodEnd ? (
                  <Button variant="outline" onClick={() => changeSubscription({ action: "resume" })} disabled={pending}>
                    {t("resume")}
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => changeSubscription({ action: "cancel" })} disabled={pending}>
                    {t("cancel")}
                  </Button>
                )}
                {state.recurringProvider === "stripe" ? (
                  <Button variant="ghost" onClick={openPortal} disabled={pending}>
                    {t("portal")}
                    <ExternalLink className="ml-1 size-4" />
                  </Button>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {request ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("requestTitle")}</CardTitle>
            <CardDescription>{t("requestWaiting")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p>
              {PLAN_IDS.includes(request.plan as PlanId) ? t(`plans.${request.plan}`) : request.plan},{" "}
              {t("months", { count: request.months })} · {formatMoney(request.amount, parseCurrency(request.currency))}{" "}
              · {formatDate(request.created_at)}
            </p>
            {canPay ? (
              <Button variant="outline" onClick={cancelRequest} disabled={pending}>
                {t("cancelRequest")}
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {!isLegacy && canPay && !hasRecurring && !request ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("choosePlan")}</CardTitle>
            {isManual ? <CardDescription>{t("manualNote")}</CardDescription> : null}
          </CardHeader>
          <CardContent className="space-y-6">
            {planPicker}
            <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-lg font-semibold">{t("total", { amount: total })}</p>
              <Button onClick={pay} disabled={pending || !paymentsAvailable}>
                {pending ? t("paying") : isManual ? t("sendRequest") : t("pay")}
              </Button>
            </div>
            {!paymentsAvailable ? (
              <p className="text-muted-foreground text-sm">{t("errors.paymentsUnavailable")}</p>
            ) : providerId === "stripe" ? (
              <p className="text-muted-foreground text-sm">{t("stripeNote")}</p>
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
