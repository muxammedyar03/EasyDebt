"use client";

import React, { useTransition } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DebtStatusBadge, getDebtStatus } from "@/components/status/debt-status-badge";
import { CreditCard, Smartphone, Wallet } from "lucide-react";
import type { CashReport, CashReportRow } from "@/lib/services/reports.service";
import { REPORT_PAGE_SIZE } from "@/lib/report-query";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMoney, useShopLocale } from "@/lib/shop-locale-context";
import { getPaymentTypeClass } from "@/lib/utils";

type Props = { report: CashReport; debtLimit: number };
type Money = ReturnType<typeof useMoney>;
type ListKind = "payments" | "debts";

export default function CashClient({ report, debtLimit }: Props) {
  const money = useMoney();
  const { timeZone } = useShopLocale();
  const { date: selectedDate, range: timeRange, paymentsPage, debtsPage } = report.query;
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const totals = {
    cash: Number(report.totals.cash),
    card: Number(report.totals.card),
    click: Number(report.totals.click),
    totalPayments: Number(report.totals.total_payments),
    totalDebts: Number(report.totals.total_debts),
  };
  const navigate = (changes: Record<string, string>) => {
    const next = new URLSearchParams({
      date: selectedDate,
      range: timeRange,
      paymentsPage: String(paymentsPage),
      debtsPage: String(debtsPage),
    });
    Object.entries(changes).forEach(([key, value]) => next.set(key, value));
    startTransition(() => router.replace(`/dashboard/reports?${next}`, { scroll: false }));
  };
  const goToPage = (kind: ListKind, page: number) => navigate({ [`${kind}Page`]: String(page) });

  return (
    <div className="w-full space-y-6" aria-busy={pending}>
      <fieldset inert={pending} className="min-w-0 space-y-6">
        <MethodTotals cash={totals.cash} card={totals.card} click={totals.click} money={money} />
        <PaymentDebtLists
          report={report}
          debtLimit={debtLimit}
          money={money}
          timeZone={timeZone}
          totalPayments={totals.totalPayments}
          totalDebts={totals.totalDebts}
          onPage={goToPage}
        />
      </fieldset>
    </div>
  );
}

/** Cash, card and Click totals for the selected period. */
function MethodTotals({ cash, card, click, money }: { cash: number; card: number; click: number; money: Money }) {
  const tPayment = useTranslations("payment");
  return (
    <div className="bg-card grid divide-y rounded-xl border md:grid-cols-3 md:gap-3 md:divide-y-0 md:rounded-none md:border-0 md:bg-transparent">
      <div className="md:bg-card px-4 py-3 md:rounded-xl md:border">
        <div className="text-muted-foreground flex items-center justify-between text-sm">
          <h3>{tPayment("cash")}</h3>
          <Wallet className="text-muted-foreground h-4 w-4" />
        </div>
        <div className="mt-1 text-xl font-semibold tabular-nums">{money(cash)}</div>
      </div>
      <div className="md:bg-card px-4 py-3 md:rounded-xl md:border">
        <div className="text-muted-foreground flex items-center justify-between text-sm">
          <h3>{tPayment("card")}</h3>
          <CreditCard className="text-muted-foreground h-4 w-4" />
        </div>
        <div className="mt-1 text-xl font-semibold tabular-nums">{money(card)}</div>
      </div>
      <div className="md:bg-card px-4 py-3 md:rounded-xl md:border">
        <div className="text-muted-foreground flex items-center justify-between text-sm">
          <h3>{tPayment("click")}</h3>
          <Smartphone className="text-muted-foreground h-4 w-4" />
        </div>
        <div className="mt-1 text-xl font-semibold tabular-nums">{money(click)}</div>
      </div>
    </div>
  );
}

/** The "Payments" and "Debts" tabs with their lists and pagination. */
function PaymentDebtLists({
  report,
  debtLimit,
  money,
  timeZone,
  totalPayments,
  totalDebts,
  onPage,
}: {
  report: CashReport;
  debtLimit: number;
  money: Money;
  timeZone: string;
  totalPayments: number;
  totalDebts: number;
  onPage: (kind: ListKind, page: number) => void;
}) {
  const t = useTranslations("reports");
  const tPayment = useTranslations("payment");
  const common = useTranslations("common");
  const locale = useLocale();
  const dateLocale = locale === "ru" ? "ru-RU" : "uz-UZ";
  const { paymentsPage, debtsPage } = report.query;
  const filteredPayments = report.payments;
  const filteredDebts = report.debts;

  function debtLimitStatus(data: CashReportRow) {
    return getDebtStatus({
      totalDebt: Number(data.debitor_total_debt),
      isOverdue: Boolean(data.debitor_is_overdue),
      debtLimit,
    });
  }

  const paymentTypeLabel = (type: CashReportRow["payment_type"]) => {
    if (type === "CASH") return tPayment("cash");
    if (type === "CARD") return tPayment("card");
    return tPayment("click");
  };

  const pagination = (kind: ListKind, count: number, page: number) => {
    const total = Math.max(1, Math.ceil(count / REPORT_PAGE_SIZE));
    return (
      <nav
        aria-label={kind === "payments" ? t("paymentsList") : t("debtsList")}
        className="flex items-center justify-center gap-3 pt-4"
      >
        <Button variant="outline" disabled={page <= 1} onClick={() => onPage(kind, page - 1)}>
          {common("previous")}
        </Button>
        <span className="text-xs sm:text-sm">{common("pageOf", { current: page, total })}</span>
        <Button variant="outline" disabled={page >= total} onClick={() => onPage(kind, page + 1)}>
          {common("next")}
        </Button>
      </nav>
    );
  };

  return (
    <Tabs defaultValue="payments" className="space-y-4">
      <TabsList className="grid h-10 w-full grid-cols-2 md:w-1/2 lg:w-1/3">
        <TabsTrigger value="payments">{t("paymentsTab", { count: report.totals.payments_count })}</TabsTrigger>
        <TabsTrigger value="debts">{t("debtsTab", { count: report.totals.debts_count })}</TabsTrigger>
      </TabsList>

      <TabsContent value="payments" className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">{t("paymentsList")}</h2>
          <p className="text-muted-foreground pb-4 text-base">{t("totalAmount", { amount: money(totalPayments) })}</p>
          <div>
            <div className="space-y-3">
              {filteredPayments.length === 0 ? (
                <p className="text-muted-foreground py-8 text-center">{t("noPayments")}</p>
              ) : (
                filteredPayments.map((payment) => (
                  <Link
                    key={payment.id}
                    href={`/dashboard/debtors/${payment.debtor_external_id}`}
                    className="bg-card hover:bg-muted/40 focus-visible:ring-ring flex flex-col justify-between gap-y-4 rounded-xl border p-4 transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none lg:grid lg:grid-cols-3 lg:items-center lg:gap-y-0"
                  >
                    <div className="space-y-1">
                      <div className="flex gap-x-3">
                        <p className="font-medium">{payment.debtor_name}</p>
                        <DebtStatusBadge
                          status={debtLimitStatus(payment)}
                          className="flex h-8 max-w-32 min-w-0 justify-self-start"
                        />
                      </div>
                      <p className="text-muted-foreground text-sm">
                        {new Date(payment.created_at).toLocaleString(dateLocale, { timeZone })}
                      </p>
                      {payment.note && (
                        <p className="text-muted-foreground text-sm">{t("notePrefix", { note: payment.note })}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <p className="text-muted-foreground text-sm">{t("totalDebtLabel")}</p>
                      <p className="text-foreground font-medium tabular-nums">
                        {money(Number(payment.debitor_total_debt))}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <Badge
                        variant="default"
                        className={`h-8 px-3 ${getPaymentTypeClass(payment.payment_type ?? "CASH")}`}
                      >
                        {paymentTypeLabel(payment.payment_type)}
                      </Badge>
                      <span className="text-foreground w-full text-end font-semibold tabular-nums lg:w-36">
                        {money(Number(payment.amount))}
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
        {pagination("payments", report.totals.payments_count, paymentsPage)}
      </TabsContent>

      <TabsContent value="debts" className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">{t("debtsList")}</h2>
          <p className="text-muted-foreground pb-4 text-base">{t("totalAmount", { amount: money(totalDebts) })}</p>
          <div>
            <div className="space-y-3">
              {filteredDebts.length === 0 ? (
                <p className="text-muted-foreground py-8 text-center">{t("noDebts")}</p>
              ) : (
                filteredDebts.map((debt) => {
                  return (
                    <Link
                      key={debt.id}
                      href={`/dashboard/debtors/${debt.debtor_external_id}`}
                      className="bg-card hover:bg-muted/40 focus-visible:ring-ring flex flex-col justify-between gap-y-4 rounded-xl border p-4 transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none lg:grid lg:grid-cols-4 lg:items-center lg:gap-y-0"
                    >
                      <div className="col-span-2 flex justify-between space-y-1">
                        <div className="space-y-1">
                          <div className="flex gap-x-3">
                            <p className="font-medium">{debt.debtor_name}</p>
                            <DebtStatusBadge
                              status={debtLimitStatus(debt)}
                              className="flex h-8 max-w-32 min-w-0 justify-self-start"
                            />
                          </div>
                          <p className="text-muted-foreground text-sm">
                            {new Date(debt.created_at).toLocaleString(dateLocale, { timeZone })}
                          </p>
                          {debt.note && <p className="text-muted-foreground text-sm">{debt.note}</p>}
                        </div>
                      </div>
                      <div className="flex items-center justify-between space-y-2">
                        <div>
                          <p className="text-muted-foreground text-sm">{t("totalDebtLabel")}</p>
                          <p className="text-foreground font-medium tabular-nums">
                            {money(Number(debt.debitor_total_debt))}
                          </p>
                        </div>
                        <span className="text-foreground flex font-semibold tabular-nums lg:hidden lg:justify-end lg:text-end">
                          {money(Number(debt.amount))}
                        </span>
                      </div>
                      <span className="text-foreground hidden font-semibold tabular-nums lg:flex lg:justify-end lg:text-end">
                        {money(Number(debt.amount))}
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </div>
        {pagination("debts", report.totals.debts_count, debtsPage)}
      </TabsContent>
    </Tabs>
  );
}
