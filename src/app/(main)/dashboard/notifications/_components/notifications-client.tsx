"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NotificationsHeader } from "./notifications-header";
import { NotificationsFilters } from "./notifications-filters";
import { NotificationCardMobile } from "./notification-card-mobile";
import { NotificationCardDesktop } from "./notification-card-desktop";
import { useIsMobile } from "@/hooks/use-mobile";

export type NotificationItem = {
  id: number;
  user_id: number | null;
  debtor_id: number | null;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  created_at_text: string;
  debtor_external_id?: string | null;
  debtor_name?: string | null;
  debtor_total_debt?: number | null;
};

/** Order of the groups on the page; each is one notification type. */
export const NOTIFICATION_GROUPS = [
  "PAYMENT_REMINDER",
  "OVERDUE_PAYMENT",
  "DEBT_LIMIT_EXCEEDED",
  "HOSTING_REMINDER",
] as const;

interface Props {
  items: NotificationItem[];
  total: number;
  page: number;
  pageSize: number;
  query: string;
  type?: string;
  read?: string;
  unreadByType?: Record<string, number>;
}

export default function NotificationsClient({
  items,
  total,
  page,
  pageSize,
  query,
  type,
  read,
  unreadByType = {},
}: Props) {
  const t = useTranslations("notifications");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const searchParams = useSearchParams();
  const isMobile = useIsMobile();
  const [search, setSearch] = React.useState<string>(query ?? "");
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);

  const updateParams = React.useCallback(
    (patch: Record<string, string | undefined>) => {
      const params = new URLSearchParams(searchParams?.toString());
      Object.entries(patch).forEach(([k, v]) => {
        if (v === undefined || v === "") params.delete(k);
        else params.set(k, v);
      });
      router.push(`/dashboard/notifications?${params.toString()}`);
    },
    [router, searchParams],
  );

  return (
    <Card className="space-y-4 p-2 lg:p-4 2xl:p-6">
      <NotificationsHeader updateParams={updateParams} />
      <NotificationsFilters
        search={search}
        setSearch={setSearch}
        updateParams={updateParams}
        type={type ?? ""}
        read={read ?? ""}
      />

      <nav className="flex flex-wrap gap-2" aria-label={t("groupsLabel")}>
        {[undefined, ...NOTIFICATION_GROUPS].map((group) => {
          const active = (type || undefined) === group;
          const count = group
            ? (unreadByType[group] ?? 0)
            : Object.values(unreadByType).reduce((sum, value) => sum + value, 0);
          return (
            <Button
              key={group ?? "all"}
              size="sm"
              variant={active ? "default" : "outline"}
              onClick={() => updateParams({ type: group, read: undefined, page: "1" })}
              className="gap-2"
            >
              {group ? t(`group.${group}`) : t("group.all")}
              {count > 0 && <span className="bg-background/20 rounded-full px-1.5 text-xs tabular-nums">{count}</span>}
            </Button>
          );
        })}
      </nav>

      <div className="space-y-4">
        {items.length === 0 ? (
          <div className="text-muted-foreground rounded-md border p-6 text-center text-sm">{t("empty")}</div>
        ) : (
          // Without a type filter the page is split into one section per type.
          (type ? [type] : NOTIFICATION_GROUPS).map((group) => {
            const groupItems = items.filter((n) => n.type === group);
            if (!groupItems.length) return null;
            return (
              <section key={group} aria-label={t(`group.${group}`)}>
                {!type && (
                  <h2 className="text-muted-foreground mb-2 text-sm font-medium">
                    {t(`group.${group}`)} ({groupItems.length})
                  </h2>
                )}
                <div className="divide-y rounded-md border">
                  {groupItems.map((n) =>
                    isMobile ? (
                      <NotificationCardMobile key={n.id} n={n} updateParams={updateParams} />
                    ) : (
                      <NotificationCardDesktop key={n.id} n={n} updateParams={updateParams} />
                    ),
                  )}
                </div>
              </section>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between">
        <div className="text-muted-foreground text-sm">{tCommon("total", { count: total })}</div>
        <div className="flex items-center gap-2">
          <Button variant="outline" disabled={page <= 1} onClick={() => updateParams({ page: String(page - 1) })}>
            {tCommon("previous")}
          </Button>
          <span className="text-sm">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            disabled={page >= totalPages}
            onClick={() => updateParams({ page: String(page + 1) })}
          >
            {tCommon("next")}
          </Button>
        </div>
      </div>
    </Card>
  );
}
