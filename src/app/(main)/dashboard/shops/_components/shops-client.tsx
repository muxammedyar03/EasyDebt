"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Pencil, Plus, Store } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AccountShop } from "@/lib/shops/account-shops";
import { CURRENCY_CODES } from "@/lib/shop-locale";

type ShopsClientProps = {
  shops: AccountShop[];
  currentClientId: number;
  maxShops: number | null;
  canManage: boolean;
  canWrite: boolean;
  canOpenBilling: boolean;
};

const KNOWN_ERRORS = ["limitReached", "readOnly", "notOwner", "currentShop", "mainShop", "invalid"];

async function send(url: string, method: "POST" | "PATCH", body: unknown) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { ok: response.ok, data: await response.json().catch(() => ({})) };
}

export function ShopsClient({
  shops,
  currentClientId,
  maxShops,
  canManage,
  canWrite,
  canOpenBilling,
}: ShopsClientProps) {
  const t = useTranslations("shops");
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [currency, setCurrency] = React.useState<string>("");
  const [renaming, setRenaming] = React.useState<AccountShop | null>(null);
  const [newName, setNewName] = React.useState("");

  const activeCount = shops.filter((s) => s.is_active).length;
  const limitReached = maxShops !== null && activeCount >= maxShops;

  const fail = (error?: string) =>
    toast.error(t(`errors.${KNOWN_ERRORS.includes(error ?? "") ? error : "serverError"}`));

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return fail("invalid");
    setPending(true);
    try {
      const { ok, data } = await send("/api/shops", "POST", { name: name.trim(), currency: currency || null });
      if (!ok) return fail(data.error);
      toast.success(t("created"));
      setName("");
      setCurrency("");
      setCreateOpen(false);
      router.refresh();
    } finally {
      setPending(false);
    }
  };

  const update = async (shop: AccountShop, body: { name?: string; is_active?: boolean }) => {
    if (body.is_active === false && !window.confirm(t("deactivateConfirm"))) return;
    setPending(true);
    try {
      const { ok, data } = await send(`/api/shops/${shop.id}`, "PATCH", body);
      if (!ok) return fail(data.error);
      toast.success(t("saved"));
      setRenaming(null);
      router.refresh();
    } finally {
      setPending(false);
    }
  };

  const open = async (shop: AccountShop) => {
    setPending(true);
    try {
      const { ok, data } = await send("/api/auth/change-client", "POST", { clientId: shop.id });
      if (!ok) return fail(data.error);
      toast.success(t("switched", { name: shop.name }));
      window.location.assign("/dashboard/default");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm">
            <p>{maxShops === null ? t("limitUnlimited") : t("limit", { used: activeCount, limit: maxShops })}</p>
            {limitReached ? <p className="text-muted-foreground mt-1">{t("limitReached")}</p> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {limitReached && canOpenBilling ? (
              <Button asChild variant="outline">
                <Link href="/dashboard/billing">{t("upgrade")}</Link>
              </Button>
            ) : null}
            {canManage ? (
              <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogTrigger asChild>
                  <Button disabled={limitReached || !canWrite}>
                    <Plus className="mr-1 size-4" />
                    {t("add")}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <form onSubmit={create} className="space-y-4">
                    <DialogHeader>
                      <DialogTitle>{t("add")}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-2">
                      <Label htmlFor="shop-name">{t("name")}</Label>
                      <Input id="shop-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
                    </div>
                    <div className="space-y-2">
                      <Label>{t("currency")}</Label>
                      <Select value={currency} onValueChange={setCurrency}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder={shops.find((s) => s.is_main)?.currency ?? "UZS"} />
                        </SelectTrigger>
                        <SelectContent>
                          {CURRENCY_CODES.map((code) => (
                            <SelectItem key={code} value={code}>
                              {code}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <DialogFooter>
                      <Button type="submit" disabled={pending}>
                        {pending ? t("creating") : t("create")}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("name")}</TableHead>
              <TableHead>{t("debtors")}</TableHead>
              <TableHead>{t("users")}</TableHead>
              <TableHead>{t("status")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {shops.map((shop) => (
              <TableRow key={shop.id}>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-2 font-medium">
                    <Store className="text-muted-foreground size-4" />
                    {shop.name}
                    {shop.is_main ? <Badge variant="secondary">{t("main")}</Badge> : null}
                    {shop.id === currentClientId ? <Badge variant="outline">{t("current")}</Badge> : null}
                  </div>
                </TableCell>
                <TableCell>{shop.debtors.toLocaleString("ru-RU")}</TableCell>
                <TableCell>{shop.users}</TableCell>
                <TableCell>{shop.is_active ? null : <Badge variant="destructive">{t("inactive")}</Badge>}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    {shop.is_active && shop.id !== currentClientId ? (
                      <Button size="sm" variant="outline" onClick={() => open(shop)} disabled={pending}>
                        {t("open")}
                      </Button>
                    ) : null}
                    {canManage ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={t("rename")}
                        onClick={() => {
                          setRenaming(shop);
                          setNewName(shop.name);
                        }}
                      >
                        <Pencil className="size-4" />
                      </Button>
                    ) : null}
                    {canManage && !shop.is_main && shop.id !== currentClientId ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => update(shop, { is_active: !shop.is_active })}
                        disabled={pending}
                      >
                        {shop.is_active ? t("deactivate") : t("activate")}
                      </Button>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={renaming !== null} onOpenChange={(v) => !v && setRenaming(null)}>
        <DialogContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (renaming) void update(renaming, { name: newName.trim() });
            }}
            className="space-y-4"
          >
            <DialogHeader>
              <DialogTitle>{t("rename")}</DialogTitle>
            </DialogHeader>
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={100} />
            <DialogFooter>
              <Button type="submit" disabled={pending || newName.trim().length < 2}>
                {t("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
