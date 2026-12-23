"use client";

import * as React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ViewStatsCards } from "@/features/view-debtor/ui/stats-cards";
import { ViewDebtorTimeline } from "@/features/view-debtor/ui/debtor-timeline";
import { Phone, MapPin, Calendar, Landmark, CheckCircle2, AlertCircle } from "lucide-react";
import { formatDateUz } from "@/lib/format";
import { useMoney } from "@/lib/shop-locale-context";
import { getPaymentTypeClass } from "@/lib/utils";
import type { ViewDebtorComputed } from "@/features/view-debtor/model";
import type { DebtorDomain } from "@/types/domain";
import { useTranslations } from "next-intl";
import { PoweredByEasyDebt, PublicShopHero, type PublicShop } from "./public-shop-hero";

interface PublicDebtorClientProps {
  debtor: DebtorDomain;
  initialViewValue: ViewDebtorComputed;
  shop: PublicShop;
}

export function PublicDebtorClient({ debtor, initialViewValue, shop }: PublicDebtorClientProps) {
  const money = useMoney();
  const t = useTranslations("publicShare");
  const { stats, rating, timeline, firstDebtDate, daysSinceFirstDebt, lastPayment, nextDueDate } = initialViewValue;

  const viewValue = {
    debtor,
    stats,
    rating,
    timeline,
    firstDebtDate,
    daysSinceFirstDebt,
    lastPayment,
    nextDueDate,
    refresh: async () => {},
  };

  const [debtPage, setDebtPage] = React.useState(1);
  const [paymentPage, setPaymentPage] = React.useState(1);
  const itemsPerPage = 10;

  const paginatedDebts = React.useMemo(() => {
    const debts = debtor.debts ?? [];
    const startIndex = (debtPage - 1) * itemsPerPage;
    return debts.slice(startIndex, startIndex + itemsPerPage);
  }, [debtor.debts, debtPage]);

  const paginatedPayments = React.useMemo(() => {
    const payments = debtor.payments ?? [];
    const startIndex = (paymentPage - 1) * itemsPerPage;
    return payments.slice(startIndex, startIndex + itemsPerPage);
  }, [debtor.payments, paymentPage]);

  const totalDebtPages = Math.ceil((debtor.debts?.length ?? 0) / itemsPerPage);
  const totalPaymentPages = Math.ceil((debtor.payments?.length ?? 0) / itemsPerPage);

  return (
    <div className="bg-background text-foreground min-h-screen p-4 md:p-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <PublicShopHero shop={shop} balance={stats.remaining} debtorName={debtor.firstName} />

        <h2 className="text-muted-foreground pt-2 text-sm font-medium tracking-wide uppercase">{t("details")}</h2>

        {/* Brand Header */}
        <div className="flex flex-col items-center justify-between gap-4 border-b pb-6 md:flex-row md:items-start">
          <div className="text-center md:text-left">
            <div className="flex items-center justify-center gap-2 md:justify-start">
              <Landmark className="text-muted-foreground h-5 w-5" aria-hidden="true" />
              <span className="text-lg font-medium tracking-tight">{t("brand")}</span>
            </div>
            <p className="text-muted-foreground mt-1 text-sm">{t("subtitle")}</p>
          </div>

          <div className="flex items-center gap-2">
            {debtor.isOverdue ? (
              <Badge variant="destructive" className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium">
                <AlertCircle className="h-3.5 w-3.5" />
                {t("overdue")}
              </Badge>
            ) : (
              <Badge variant="default" className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t("current")}
              </Badge>
            )}
          </div>
        </div>

        {/* Debtor Profile Information Card */}
        <Card className="overflow-hidden">
          <CardContent className="p-6 md:p-8">
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <h2 className="text-foreground text-xl font-extrabold tracking-tight sm:text-2xl">
                    {debtor.firstName} {debtor.lastName}
                  </h2>
                  <p className="text-muted-foreground mt-1 text-sm font-medium">{t("profile")}</p>
                </div>

                <div className="space-y-2.5 pt-2">
                  <div className="text-foreground flex items-center gap-3">
                    <Phone className="text-primary/70 h-4.5 w-4.5" />
                    <span className="text-sm font-medium">{debtor.phoneNumber || t("noPhone")}</span>
                  </div>

                  <div className="flex items-center gap-3 text-slate-700 dark:text-slate-300">
                    <MapPin className="text-primary/70 h-4.5 w-4.5" />
                    <span className="text-sm font-medium">{debtor.address || t("noAddress")}</span>
                  </div>

                  <div className="flex items-center gap-3 text-slate-700 dark:text-slate-300">
                    <Calendar className="text-primary/70 h-4.5 w-4.5" />
                    <span className="text-sm font-medium">
                      {t("registeredAt", { date: formatDateUz(new Date(debtor.createdAt)) })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Status Box */}
              <div className="bg-muted/30 flex flex-col justify-between rounded-xl border p-5 md:ml-auto md:w-80">
                <div className="space-y-1">
                  <span className="text-muted-foreground text-xs">{t("currentBalance")}</span>
                  <div className="text-2xl font-medium tabular-nums">{money(stats.remaining)}</div>
                  <p className="text-muted-foreground text-xs font-medium">{t("balanceDue")}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t pt-4">
                  <span className="text-muted-foreground text-xs">{t("rating")}</span>
                  <span className={`text-sm font-bold ${rating.color}`}>{rating.label}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats Cards Row */}
        <ViewStatsCards value={viewValue} />

        {/* Main Tabs Content */}
        <Tabs defaultValue="debts" className="w-full space-y-6">
          <TabsList className="bg-muted grid w-full grid-cols-3 p-1 md:w-[400px]">
            <TabsTrigger value="debts" className="rounded-md">
              {t("debts")}
              <Badge variant="secondary" className="ml-1.5 border-none bg-red-500/10 text-red-600">
                {debtor.debts?.length ?? 0}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="payments" className="rounded-md">
              {t("payments")}
              <Badge variant="secondary" className="ml-1.5 border-none bg-green-500/10 text-green-600">
                {debtor.payments?.length ?? 0}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="timeline" className="rounded-md">
              {t("timeline")}
            </TabsTrigger>
          </TabsList>

          {/* Debts Tab */}
          <TabsContent value="debts" className="space-y-4">
            <Card className="overflow-hidden">
              <CardHeader className="border-b border-slate-100 pb-4 dark:border-slate-800">
                <CardTitle className="text-lg font-medium">{t("debtList")}</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {paginatedDebts.length === 0 ? (
                  <div className="text-muted-foreground py-12 text-center font-medium">{t("noDebts")}</div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/40 hover:bg-muted/40">
                          <TableHead className="w-[180px]">{t("date")}</TableHead>
                          <TableHead className="text-right">{t("amount")}</TableHead>
                          <TableHead>{t("description")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedDebts.map((debt) => (
                          <TableRow key={debt.id} className="hover:bg-muted/30">
                            <TableCell className="text-muted-foreground font-medium">
                              {formatDateUz(debt.createdAt, true)}
                            </TableCell>
                            <TableCell className="text-destructive text-right font-medium tabular-nums">
                              {money(debt.amount)}
                            </TableCell>
                            <TableCell className="max-w-[300px] truncate font-normal">
                              {debt.description || "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}

                {/* Pagination Controls */}
                {totalDebtPages > 1 && (
                  <div className="flex items-center justify-end gap-2 border-t border-slate-100 p-4 dark:border-slate-800">
                    <button
                      className="border-input bg-background hover:bg-accent inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium disabled:opacity-50"
                      onClick={() => setDebtPage((p) => Math.max(1, p - 1))}
                      disabled={debtPage === 1}
                    >
                      {t("previous")}
                    </button>
                    <span className="text-sm font-medium text-slate-500">
                      {t("pageOf", { current: debtPage, total: totalDebtPages })}
                    </span>
                    <button
                      className="border-input bg-background hover:bg-accent inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium disabled:opacity-50"
                      onClick={() => setDebtPage((p) => Math.min(totalDebtPages, p + 1))}
                      disabled={debtPage === totalDebtPages}
                    >
                      {t("next")}
                    </button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Payments Tab */}
          <TabsContent value="payments" className="space-y-4">
            <Card className="border-none shadow-sm">
              <CardHeader className="border-b border-slate-100 pb-4 dark:border-slate-800">
                <CardTitle className="text-lg font-medium">{t("paymentList")}</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {paginatedPayments.length === 0 ? (
                  <div className="text-muted-foreground py-12 text-center font-medium">{t("noPayments")}</div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50/50 hover:bg-slate-50/50 dark:bg-slate-900/30">
                          <TableHead className="w-[180px]">{t("date")}</TableHead>
                          <TableHead className="text-right">{t("amount")}</TableHead>
                          <TableHead className="w-[120px]">{t("method")}</TableHead>
                          <TableHead>{t("note")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedPayments.map((payment) => {
                          const paymentTypeLabel =
                            payment.paymentType === "CASH"
                              ? t("cash")
                              : payment.paymentType === "CLICK"
                                ? t("click")
                                : t("card");
                          return (
                            <TableRow key={payment.id} className="hover:bg-slate-50/30 dark:hover:bg-slate-900/10">
                              <TableCell className="font-medium text-slate-600 dark:text-slate-400">
                                {formatDateUz(payment.createdAt, true)}
                              </TableCell>
                              <TableCell className="text-right font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                                {money(payment.amount)}
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant="default"
                                  className={`px-2.5 py-0.5 text-xs font-semibold ${getPaymentTypeClass(payment.paymentType)}`}
                                >
                                  {paymentTypeLabel}
                                </Badge>
                              </TableCell>
                              <TableCell className="max-w-[300px] truncate font-normal">
                                {payment.note || "—"}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}

                {/* Pagination Controls */}
                {totalPaymentPages > 1 && (
                  <div className="flex items-center justify-end gap-2 border-t border-slate-100 p-4 dark:border-slate-800">
                    <button
                      className="border-input bg-background hover:bg-accent inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium disabled:opacity-50"
                      onClick={() => setPaymentPage((p) => Math.max(1, p - 1))}
                      disabled={paymentPage === 1}
                    >
                      {t("previous")}
                    </button>
                    <span className="text-sm font-medium text-slate-500">
                      {t("pageOf", { current: paymentPage, total: totalPaymentPages })}
                    </span>
                    <button
                      className="border-input bg-background hover:bg-accent inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium disabled:opacity-50"
                      onClick={() => setPaymentPage((p) => Math.min(totalPaymentPages, p + 1))}
                      disabled={paymentPage === totalPaymentPages}
                    >
                      {t("next")}
                    </button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Timeline Tab */}
          <TabsContent value="timeline">
            <ViewDebtorTimeline timeline={timeline} />
          </TabsContent>
        </Tabs>
        <PoweredByEasyDebt />
      </div>
    </div>
  );
}
