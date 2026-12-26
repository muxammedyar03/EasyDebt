"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CreditCard, Download, MoreHorizontal, Pencil } from "lucide-react";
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

import type { SubscriptionKind } from "@/lib/billing/subscription-state";

import { EditClientDialog } from "./edit-client-dialog";
import { EditSubscriptionDialog } from "./edit-subscription-dialog";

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
  /** Main shop's name when this shop is a branch (it has no subscription of its own). */
  parent_name: string | null;
  subscription: {
    plan: string;
    status: "TRIAL" | "ACTIVE" | "EXPIRED" | "CANCELED";
    ends_at: string | null;
    kind: SubscriptionKind;
  } | null;
};

type ClientsListProps = {
  clients: ClientRow[];
  currentClientId: number;
};

export function ClientsList({ clients, currentClientId }: ClientsListProps) {
  const t = useTranslations("clients");
  const tb = useTranslations("clientsBilling");
  const tPlans = useTranslations("billing");
  const locale = useLocale();
  const dateLocale = locale === "ru" ? "ru-RU" : "uz-UZ";
  const router = useRouter();
  const [pendingId, setPendingId] = React.useState<number | null>(null);
  const [editingClient, setEditingClient] = React.useState<ClientRow | null>(null);
  const [billingClient, setBillingClient] = React.useState<ClientRow | null>(null);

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
      window.location.assign("/dashboard/default");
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
      <EditSubscriptionDialog
        client={billingClient}
        open={billingClient !== null}
        onOpenChange={(open) => {
          if (!open) setBillingClient(null);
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
              <TableHead>{t("status")}</TableHead>
              <TableHead>{tb("subscription")}</TableHead>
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
                  <Badge variant={client.is_active ? "default" : "outline"}>
                    {client.is_active ? t("active") : t("inactive")}
                  </Badge>
                </TableCell>
                <TableCell>
                  {client.parent_name ? (
                    <Badge variant="outline">{tb("branchOf", { name: client.parent_name })}</Badge>
                  ) : client.subscription ? (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span>
                          {["start", "business", "pro"].includes(client.subscription.plan)
                            ? tPlans(`plans.${client.subscription.plan as "start" | "business" | "pro"}`)
                            : client.subscription.plan}
                        </span>
                        <Badge
                          variant={
                            client.subscription.kind === "expired" || client.subscription.kind === "grace"
                              ? "destructive"
                              : client.subscription.kind === "active"
                                ? "default"
                                : "secondary"
                          }
                        >
                          {tPlans(`status.${client.subscription.kind}`)}
                        </Badge>
                      </div>
                      {client.subscription.ends_at ? (
                        <div className="text-muted-foreground text-xs">
                          {tb("until", {
                            date: new Date(client.subscription.ends_at).toLocaleDateString(dateLocale, {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            }),
                          })}
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <Badge variant="outline">{tb("legacy")}</Badge>
                  )}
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
                      <DropdownMenuItem disabled={client.parent_name !== null} onClick={() => setEditingClient(client)}>
                        <Pencil className="mr-2 h-4 w-4" />
                        {t("edit")}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setBillingClient(client)}>
                        <CreditCard className="mr-2 h-4 w-4" />
                        {tb("edit")}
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
