"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

export type PaymentRating = "high" | "medium" | "critical";

const TONE: Record<PaymentRating, string> = {
  high: "bg-green-600",
  medium: "bg-amber-500",
  critical: "bg-red-600",
};

/** Payment rating shown in the debtors table and on cards: good, average or bad payer. */
export function RatingBadge({ rating, className }: { rating?: PaymentRating; className?: string }) {
  if (!rating) return <span className="text-muted-foreground">—</span>;
  return (
    <span
      className={cn(
        "inline-flex h-5 w-5 items-center rounded-full border px-2 text-xs font-medium",
        TONE[rating],
        className,
      )}
    ></span>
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
