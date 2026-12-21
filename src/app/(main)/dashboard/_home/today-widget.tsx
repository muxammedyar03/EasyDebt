"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { AlarmClock, CalendarClock, CheckCircle2, Gauge, HandCoins, Phone, TimerOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { QuickAddPayment } from "@/features/make-payment/ui";
import { useCan } from "@/lib/permissions-context";
import { useMoney } from "@/lib/shop-locale-context";
import type { TodayItem, TodayReason } from "@/lib/services/today.service";

const REASON_ICON: Record<TodayReason, typeof AlarmClock> = {
  reminder: AlarmClock,
  dueToday: CalendarClock,
  overdueToday: TimerOff,
  nearLimit: Gauge,
};

/** Small "Bugun qilish kerak" list next to the dashboard cards. */
export function TodayWidget({ items, total }: { items: TodayItem[]; total: number }) {
  const t = useTranslations("today");
  const money = useMoney();
  const locale = useLocale();
  const router = useRouter();
  const canPay = useCan("payments.create");
  const [paying, setPaying] = React.useState<TodayItem | null>(null);
  const time = (value: Date | string) =>
    new Date(value).toLocaleTimeString(locale === "ru" ? "ru-RU" : "uz-UZ", { hour: "2-digit", minute: "2-digit" });

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="px-4">
        <CardTitle className="text-base">{t("title")}</CardTitle>
        <CardDescription>{total ? t("count", { count: total }) : t("empty")}</CardDescription>
      </CardHeader>
      <CardContent className="px-4">
        {items.length === 0 ? (
          <p className="text-muted-foreground flex items-center gap-2 text-sm">
            <CheckCircle2 className="size-4 text-green-600" aria-hidden />
            {t("allClear")}
          </p>
        ) : (
          <ul className="divide-y">
            {items.map((item) => {
              const Icon = REASON_ICON[item.reasons[0]];
              return (
                <li key={item.debtorId} className="flex items-center gap-3 py-2">
                  <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/dashboard/debtors/${item.externalId}`}
                      className="block truncate text-sm font-medium hover:underline"
                    >
                      {item.name}
                    </Link>
                    <p className="text-muted-foreground truncate text-xs">
                      {item.reasons
                        .map((reason) =>
                          reason === "reminder" && item.reminderAt
                            ? t("reason.reminderAt", { time: time(item.reminderAt) })
                            : t(`reason.${reason}`),
                        )
                        .join(" · ")}
                      {" · "}
                      <span className="tabular-nums">{money(item.totalDebt)}</span>
                    </p>
                  </div>
                  {canPay && (
                    <Button size="sm" variant="outline" className="h-8 px-2" onClick={() => setPaying(item)}>
                      <HandCoins className="size-4" />
                      <span className="sr-only sm:not-sr-only">{t("takePayment")}</span>
                    </Button>
                  )}
                  {item.phone ? (
                    <Button size="sm" variant="ghost" className="h-8 px-2" asChild>
                      <a href={`tel:${item.phone}`} aria-label={t("call", { name: item.name })}>
                        <Phone className="size-4" />
                      </a>
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        {total > items.length && (
          <p className="text-muted-foreground mt-2 text-xs">{t("more", { count: total - items.length })}</p>
        )}
      </CardContent>
      {paying && (
        <QuickAddPayment
          open={Boolean(paying)}
          onOpenChange={(open) => !open && setPaying(null)}
          debtorId={paying.debtorId}
          debtorName={paying.name}
          totalDebt={paying.totalDebt}
          onSuccess={() => {
            setPaying(null);
            router.refresh();
          }}
        />
      )}
    </Card>
  );
}
