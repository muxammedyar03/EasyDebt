"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PLAN_IDS, TRIAL_PLAN, type PlanId } from "@/lib/billing/plans";

import type { ClientRow } from "./clients-list";

const STATUSES = ["TRIAL", "ACTIVE", "EXPIRED", "CANCELED"] as const;
type Status = (typeof STATUSES)[number];

function toDateInput(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

type Props = {
  client: ClientRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Super admin sets a shop's plan, status and end date by hand. */
export function EditSubscriptionDialog({ client, open, onOpenChange }: Props) {
  const t = useTranslations("clientsBilling");
  const tb = useTranslations("billing");
  const router = useRouter();
  const [plan, setPlan] = React.useState<PlanId>(TRIAL_PLAN);
  const [status, setStatus] = React.useState<Status>("ACTIVE");
  const [endsAt, setEndsAt] = React.useState(toDateInput(null));
  const [isLoading, setIsLoading] = React.useState(false);

  React.useEffect(() => {
    if (!client || !open) return;
    const sub = client.subscription;
    setPlan(sub && (PLAN_IDS as readonly string[]).includes(sub.plan) ? (sub.plan as PlanId) : TRIAL_PLAN);
    setStatus(sub?.status ?? "ACTIVE");
    setEndsAt(toDateInput(sub?.ends_at));
  }, [client, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return;
    setIsLoading(true);
    try {
      const response = await fetch(`/api/clients/${client.id}/subscription`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        // End of the chosen day, so "until 31 May" includes 31 May.
        body: JSON.stringify({ plan, status, ends_at: `${endsAt}T23:59:59.000Z` }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || t("error"));
      toast.success(t("saved"));
      onOpenChange(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("error"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {t("editTitle")}
              {client ? `: ${client.name}` : ""}
            </DialogTitle>
            <DialogDescription>{t("editDescription")}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>{t("plan")}</Label>
              <Select value={plan} onValueChange={(v) => setPlan(v as PlanId)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLAN_IDS.map((id) => (
                    <SelectItem key={id} value={id}>
                      {tb(`plans.${id}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>{t("status")}</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as Status)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(`statuses.${s}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="subscription-ends-at">{t("endsAt")}</Label>
              <Input
                id="subscription-ends-at"
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
