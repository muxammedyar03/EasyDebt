"use client";

import { useTranslations } from "next-intl";
import { Gauge, StickyNote } from "lucide-react";

import { TagChips } from "@/components/status/rating-badge";
import { useMoney } from "@/lib/shop-locale-context";
import type { DebtorDomain } from "@/types/domain";

/** Tags, own limit and the shop's note about this debtor; hidden when none is set. */
export function DebtorInfoCard({ debtor }: { debtor: DebtorDomain }) {
  const t = useTranslations("debtor");
  const money = useMoney();
  const hasTags = Boolean(debtor.tags?.length);
  if (!hasTags && !debtor.note && !debtor.debtLimit) return null;
  return (
    <div className="bg-card flex flex-col gap-2 rounded-xl border p-4 text-sm">
      {hasTags && <TagChips tags={debtor.tags} />}
      {debtor.debtLimit ? (
        <p className="text-muted-foreground flex items-center gap-2">
          <Gauge className="size-4" aria-hidden />
          {t("ownLimitShort", { amount: money(debtor.debtLimit) })}
        </p>
      ) : null}
      {debtor.note && (
        <p className="flex items-start gap-2 whitespace-pre-line">
          <StickyNote className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden />
          {debtor.note}
        </p>
      )}
    </div>
  );
}
