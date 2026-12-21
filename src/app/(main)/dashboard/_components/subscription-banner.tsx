import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import type { SubscriptionState } from "@/lib/billing/subscription-state";
import { GRACE_DAYS } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";

/** Days before the trial ends when the banner starts to show. */
const TRIAL_WARNING_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Warns the shop when its trial is about to end, payment is overdue, or it has become read-only. */
export async function SubscriptionBanner({
  state,
  canOpenBilling,
}: {
  state: SubscriptionState;
  canOpenBilling: boolean;
}) {
  const showTrial = state.kind === "trial" && (state.daysLeft ?? 0) <= TRIAL_WARNING_DAYS;
  if (!showTrial && state.kind !== "grace" && state.kind !== "expired") return null;

  const t = await getTranslations("billing.banner");
  const graceDaysLeft = state.endsAt
    ? Math.max(0, Math.ceil((state.endsAt.getTime() + GRACE_DAYS * DAY_MS - Date.now()) / DAY_MS))
    : 0;
  const message =
    state.kind === "expired"
      ? t("expired")
      : state.kind === "grace"
        ? t("grace", { days: graceDaysLeft })
        : t("trial", { days: state.daysLeft ?? 0 });

  return (
    <div
      role="status"
      className={cn(
        "mb-4 flex flex-col gap-3 rounded-xl border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between",
        state.kind === "expired"
          ? "border-destructive/40 bg-destructive/10 text-destructive"
          : "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
      )}
    >
      <span className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        {message}
      </span>
      {canOpenBilling ? (
        <Button asChild size="sm" variant={state.kind === "expired" ? "destructive" : "default"}>
          <Link href="/dashboard/billing">{t("action")}</Link>
        </Button>
      ) : null}
    </div>
  );
}
