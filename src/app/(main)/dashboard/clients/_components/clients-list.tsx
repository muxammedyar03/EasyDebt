"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Download, MoreHorizontal, Pencil } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { EditClientDialog } from "./edit-client-dialog";

const EXPORT_TABLE_OPTIONS = [
  "debtors",
  "debts",
  "payments",
  "companies",
  "company_debts",
  "company_payments",
] as const;

export type ClientRow = {
  id: number;
  name: string;
  slug: string;
  is_active: boolean;
  created_at: string;
  users_count: number;
  debtors_count: number;
  /** YYYY-MM-DD the shop is paid up to; null when not tracked. */
  paid_until?: string | null;
  last_activity_at?: string | null;
  /** New debtors per month, oldest first, matching `months`. */
  new_debtors_by_month?: number[];
};

type ClientsListProps = {
  clients: ClientRow[];
  currentClientId: number;
  months?: string[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** paid: more than a week left; dueSoon: a week or less; overdue: date passed; none: not tracked. */
export function paymentState(paidUntil: string | null | undefined, now = new Date()) {
  if (!paidUntil) return { state: "none" as const, days: null };
  const end = new Date(`${paidUntil}T23:59:59.999Z`).getTime();
  const days = Math.ceil((end - now.getTime()) / DAY_MS);
  if (days < 0) return { state: "overdue" as const, days };
  if (days <= 7) return { state: "dueSoon" as const, days };
  return { state: "paid" as const, days };
}

const PAYMENT_TONE = {
  paid: "border-green-600/30 bg-green-600/15 text-green-700 dark:text-green-400",
  dueSoon: "border-amber-600/30 bg-amber-500/15 text-amber-800 dark:text-amber-300",
  overdue: "border-red-600/30 bg-red-600/15 text-red-700 dark:text-red-400",
  none: "text-muted-foreground",
} as const;

/** Tiny bar chart of new debtors per month. */
function GrowthBars({ values, months, label }: { values: number[]; months: string[]; label: string }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-8 items-end gap-0.5" role="img" aria-label={label}>
      {values.map((value, index) => (
        <div
          key={months[index] ?? index}
          title={`${months[index] ?? ""}: ${value}`}
          className="bg-primary/70 w-2 rounded-sm"
          style={{ height: `${Math.max(8, (value / max) * 100)}%`, opacity: value ? 1 : 0.25 }}
        />
      ))}
    </div>
  );
}

export function ClientsList({ clients, currentClientId, months = [] }: ClientsListProps) {
  const t = useTranslations("clients");
  const locale = useLocale();
  const dateLocale = locale === "ru" ? "ru-RU" : "uz-UZ";
  const router = useRouter();
  const [pendingId, setPendingId] = React.useState<number | null>(null);
  const [editingClient, setEditingClient] = React.useState<ClientRow | null>(null);

  const toggleActive = async (client: ClientRow) => {
    setPendingId(client.id);
    try {
      const response = await fetch(`/api/clients/${client.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !client.is_active }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || t("updateError"));
      }
      toast.success(client.is_active ? t("deactivated") : t("activated"));
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("updateError"));
    } finally {
      setPendingId(null);
    }
  };

  const switchTo = async (client: ClientRow) => {
    if (client.id === currentClientId) return;
    setPendingId(client.id);
    try {
      const response = await fetch("/api/auth/change-client", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: client.id }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || t("switchError"));
      }
      toast.success(t("switchSuccess", { name: client.name }));
      window.location.assign("/dashboard");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("switchError"));
      setPendingId(null);
    }
  };

  if (clients.length === 0) {
    return <p className="text-muted-foreground p-6 text-sm">{t("empty")}</p>;
  }

  return (
    <>
      <EditClientDialog
        client={editingClient}
        open={editingClient !== null}
        onOpenChange={(open) => {
          if (!open) setEditingClient(null);
        }}
      />
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("name")}</TableHead>
              <TableHead>{t("slug")}</TableHead>
              <TableHead>{t("usersCount")}</TableHead>
              <TableHead>{t("debtorsCount")}</TableHead>
              <TableHead>{t("growth")}</TableHead>
              <TableHead>{t("payment")}</TableHead>
              <TableHead>{t("lastActivity")}</TableHead>
              <TableHead>{t("status")}</TableHead>
              <TableHead>{t("created")}</TableHead>
              <TableHead className="w-[60px]">
                <span className="sr-only">{t("moreActions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {clients.map((client) => (
              <TableRow key={client.id} data-state={client.id === currentClientId ? "selected" : undefined}>
                <TableCell className="font-medium">
                  {client.name}
                  {client.id === currentClientId && (
                    <Badge variant="secondary" className="ml-2">
                      {t("current")}
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">{client.slug}</TableCell>
                <TableCell>{client.users_count}</TableCell>
                <TableCell>{client.debtors_count}</TableCell>
                <TableCell>
                  <GrowthBars
                    values={client.new_debtors_by_month ?? []}
                    months={months}
                    label={t("growthLabel", { total: (client.new_debtors_by_month ?? []).reduce((a, b) => a + b, 0) })}
                  />
                </TableCell>
                <TableCell>
                  {(() => {
                    const payment = paymentState(client.paid_until);
                    return payment.state === "none" ? (
                      <span className="text-muted-foreground text-xs">{t("paymentNone")}</span>
                    ) : (
                      <Badge variant="outline" className={PAYMENT_TONE[payment.state]}>
                        {t(`payment_${payment.state}`, {
                          days: Math.abs(payment.days ?? 0),
                          date: client.paid_until ?? "",
                        })}
                      </Badge>
                    );
                  })()}
                </TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {client.last_activity_at
                    ? new Date(client.last_activity_at).toLocaleString(dateLocale, {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "—"}
                </TableCell>
                <TableCell>
                  <Badge variant={client.is_active ? "default" : "outline"}>
                    {client.is_active ? t("active") : t("inactive")}
                  </Badge>
                </TableCell>
                <TableCell>
                  {new Date(client.created_at).toLocaleDateString(dateLocale, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("moreActions")}
                        disabled={pendingId === client.id}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setEditingClient(client)}>
                        <Pencil className="mr-2 h-4 w-4" />
                        {t("edit")}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => switchTo(client)} disabled={client.id === currentClientId}>
                        {t("enterStore")}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => toggleActive(client)}>
                        {client.is_active ? t("deactivate") : t("activate")}
                      </DropdownMenuItem>
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger>
                          <Download className="mr-2 h-4 w-4" />
                          {t("exportCsv")}
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent>
                          <DropdownMenuItem asChild>
                            <a href={`/api/clients/${client.id}/export?table=all`} download>
                              {t("exportTable.all")}
                            </a>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {EXPORT_TABLE_OPTIONS.map((table) => (
                            <DropdownMenuItem key={table} asChild>
                              <a href={`/api/clients/${client.id}/export?table=${table}`} download>
                                {t(`exportTable.${table}`)}
                              </a>
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
