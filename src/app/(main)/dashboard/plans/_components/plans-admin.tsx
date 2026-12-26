"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PLAN_IDS, type Plan, type PlanCatalog, type PlanId } from "@/lib/billing/plans";
import { CURRENCY_CODES, type CurrencyCode } from "@/lib/shop-locale";

type PlansAdminProps = {
  plans: PlanCatalog;
  subscribers: Record<string, number>;
  canManage: boolean;
  stripe: { currency: string; live: boolean } | null;
};

type Draft = {
  prices: Record<CurrencyCode, string>;
  maxUsers: string;
  maxDebtors: string;
  maxShops: string;
  active: boolean;
  highlighted: boolean;
};

const toDraft = (plan: Plan): Draft => ({
  prices: Object.fromEntries(CURRENCY_CODES.map((c) => [c, String(plan.monthlyPrice[c])])) as Record<
    CurrencyCode,
    string
  >,
  maxUsers: plan.limits.maxUsers?.toString() ?? "",
  maxDebtors: plan.limits.maxDebtors?.toString() ?? "",
  maxShops: plan.limits.maxShops?.toString() ?? "",
  active: plan.active !== false,
  highlighted: Boolean(plan.highlighted),
});

const parseLimit = (value: string): number | null | undefined => {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : undefined;
};

function PlanEditor({
  id,
  plan,
  subscribers,
  canManage,
}: {
  id: PlanId;
  plan: Plan;
  subscribers: number;
  canManage: boolean;
}) {
  const t = useTranslations("plansAdmin");
  const tb = useTranslations("billing");
  const router = useRouter();
  const [draft, setDraft] = React.useState<Draft>(() => toDraft(plan));
  const [saving, setSaving] = React.useState(false);

  const save = async () => {
    const limits = [parseLimit(draft.maxUsers), parseLimit(draft.maxDebtors), parseLimit(draft.maxShops)];
    const prices = CURRENCY_CODES.map((c) => Number(draft.prices[c]));
    if (limits.some((l) => l === undefined) || prices.some((p) => !Number.isFinite(p) || p < 0)) {
      toast.error(t("errors.invalid"));
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/admin/plans", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          monthlyPrice: Object.fromEntries(CURRENCY_CODES.map((c, i) => [c, prices[i]])),
          maxUsers: limits[0],
          maxDebtors: limits[1],
          maxShops: limits[2],
          active: draft.active,
          highlighted: draft.highlighted,
        }),
      });
      if (!response.ok) {
        toast.error(t(response.status === 400 ? "errors.invalid" : "errors.serverError"));
        return;
      }
      toast.success(t("saved"));
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const limitField = (key: "maxUsers" | "maxDebtors" | "maxShops") => (
    <div className="space-y-1">
      <Label htmlFor={`${id}-${key}`}>{t(key)}</Label>
      <Input
        id={`${id}-${key}`}
        inputMode="numeric"
        placeholder={t("unlimitedHint")}
        value={draft[key]}
        disabled={!canManage}
        onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
      />
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {tb(`plans.${id}`)}
          {!draft.active ? <Badge variant="outline">{tb("planInactive")}</Badge> : null}
        </CardTitle>
        <CardDescription>{t("subscribers", { count: subscribers })}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("monthlyPrice")}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {CURRENCY_CODES.map((code) => (
              <div key={code} className="space-y-1">
                <Label htmlFor={`${id}-${code}`} className="text-muted-foreground text-xs">
                  {code}
                </Label>
                <Input
                  id={`${id}-${code}`}
                  inputMode="decimal"
                  value={draft.prices[code]}
                  disabled={!canManage}
                  onChange={(e) => setDraft({ ...draft, prices: { ...draft.prices, [code]: e.target.value } })}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("limits")}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {limitField("maxShops")}
            {limitField("maxUsers")}
            {limitField("maxDebtors")}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={draft.active}
              disabled={!canManage}
              onCheckedChange={(active) => setDraft({ ...draft, active })}
            />
            {t("active")}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={draft.highlighted}
              disabled={!canManage}
              onCheckedChange={(highlighted) => setDraft({ ...draft, highlighted })}
            />
            {t("highlighted")}
          </label>
          {canManage ? (
            <Button className="ml-auto" onClick={save} disabled={saving}>
              {saving ? t("saving") : t("save")}
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export function PlansAdmin({ plans, subscribers, canManage, stripe }: PlansAdminProps) {
  const t = useTranslations("plansAdmin");
  const [syncing, setSyncing] = React.useState(false);

  const syncStripe = async () => {
    setSyncing(true);
    try {
      const response = await fetch("/api/admin/plans/stripe-sync", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast.error(data.error === "stripeOff" ? t("stripeOff") : t("errors.stripe", { message: data.message ?? "" }));
        return;
      }
      toast.success(t("stripeSynced", { created: data.created.length, unchanged: data.unchanged.length }));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      {PLAN_IDS.map((id) => (
        <PlanEditor key={id} id={id} plan={plans[id]} subscribers={subscribers[id] ?? 0} canManage={canManage} />
      ))}
      <Card>
        <CardHeader>
          <CardTitle>{t("stripeTitle")}</CardTitle>
          <CardDescription>{stripe ? t("stripeText", { currency: stripe.currency }) : t("stripeOff")}</CardDescription>
        </CardHeader>
        {stripe && canManage ? (
          <CardContent className="space-y-3">
            {stripe.live ? <p className="text-destructive text-sm font-medium">{t("stripeLiveWarning")}</p> : null}
            <Button variant="outline" onClick={syncStripe} disabled={syncing}>
              {syncing ? t("stripeSyncing") : t("stripeSync")}
            </Button>
          </CardContent>
        ) : null}
      </Card>
    </div>
  );
}
