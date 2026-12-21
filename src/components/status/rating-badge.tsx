"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

export type PaymentRating = "high" | "medium" | "critical";

const TONE: Record<PaymentRating, string> = {
  high: "border-green-600/30 bg-green-600/10 text-green-700 dark:text-green-400",
  medium: "border-amber-600/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  critical: "border-red-600/30 bg-red-600/10 text-red-700 dark:text-red-400",
};

/** Payment rating shown in the debtors table and on cards: good, average or bad payer. */
export function RatingBadge({ rating, className }: { rating?: PaymentRating; className?: string }) {
  const t = useTranslations("rating");
  if (!rating) return <span className="text-muted-foreground">—</span>;
  const label = rating === "high" ? t("good") : rating === "medium" ? t("average") : t("bad");
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full border px-2 text-xs font-medium",
        TONE[rating],
        className,
      )}
    >
      {label}
    </span>
  );
}

/** Small tag chips under a debtor's name. */
export function TagChips({ tags, className }: { tags?: string[]; className?: string }) {
  if (!tags?.length) return null;
  return (
    <span className={cn("flex flex-wrap gap-1", className)}>
      {tags.map((tag) => (
        <span key={tag} className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-[11px] font-normal">
          #{tag}
        </span>
      ))}
    </span>
  );
}
