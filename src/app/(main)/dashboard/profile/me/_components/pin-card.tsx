"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { onlyDigits } from "@/lib/pin-utils";

/** Set the screen-lock PIN the first time, or change it with the current one. */
export function PinCard({ userId }: { userId: number }) {
  const t = useTranslations("profile");
  const [current, setCurrent] = React.useState("");
  const [next, setNext] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const { data, refetch, isLoading } = useQuery({
    queryKey: ["user-pin", userId],
    queryFn: async () => {
      const res = await fetch(`/api/users/${userId}`);
      if (!res.ok) throw new Error("load");
      return (await res.json()) as { has_pin: boolean };
    },
  });
  const hasPin = data?.has_pin ?? false;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^\d{4}$/.test(next)) return toast.error(t("pinFormat"));
    if (next !== confirm) return toast.error(t("pinMismatch"));
    if (hasPin && !/^\d{4}$/.test(current)) return toast.error(t("pinCurrentRequired"));
    setSaving(true);
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          hasPin ? { action: "change_pin", current_pin: current, pin: next } : { action: "set_pin", pin: next },
        ),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((body as { error?: string }).error || t("pinError"));
      toast.success(hasPin ? t("pinChanged") : t("pinSet"));
      setCurrent("");
      setNext("");
      setConfirm("");
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("pinError"));
    } finally {
      setSaving(false);
    }
  };

  const pinInput = (id: string, value: string, set: (v: string) => void, label: string) => (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        value={value}
        onChange={(e) => set(onlyDigits(e.target.value, 4))}
        className="tracking-[0.5em]"
      />
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="size-4" />
          {t("pinTitle")}
        </CardTitle>
        <CardDescription>{hasPin ? t("pinDescChange") : t("pinDescSet")}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Loader2 className="text-muted-foreground size-5 animate-spin" />
        ) : (
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
            {hasPin && pinInput("pin-current", current, setCurrent, t("pinCurrent"))}
            {pinInput("pin-new", next, setNext, t("pinNew"))}
            {pinInput("pin-confirm", confirm, setConfirm, t("pinConfirm"))}
            <div className="flex justify-end sm:col-span-3">
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                {hasPin ? t("pinChange") : t("pinSetButton")}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
