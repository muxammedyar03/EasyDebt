"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { List, Star } from "lucide-react";

import { cn } from "@/lib/utils";

/** "List" and "Ratings" are two views of the same debtors; each keeps its own address. */
export function DebtorsViewTabs({ view, canRatings }: { view: "list" | "ratings"; canRatings: boolean }) {
  const t = useTranslations("debtorsPage");
  if (!canRatings) return null;
  const tab = (value: "list" | "ratings", href: string, label: string, Icon: typeof List) => (
    <Link
      href={href}
      aria-current={view === value ? "page" : undefined}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors",
        view === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon className="size-4" />
      {label}
    </Link>
  );
  return (
    <nav className="bg-muted inline-flex rounded-lg p-1" aria-label={t("viewsLabel")}>
      {tab("list", "/dashboard/debtors", t("viewList"), List)}
      {tab("ratings", "/dashboard/debtors?view=ratings", t("viewRatings"), Star)}
    </nav>
  );
}
