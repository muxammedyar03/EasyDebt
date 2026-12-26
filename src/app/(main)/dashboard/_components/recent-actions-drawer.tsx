"use client";

import { useTranslations } from "next-intl";
import { History } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

import { RecentActions } from "../_home/recent-actions";

/**
 * POS-width (768px to 1279px) entry point for recent actions: a history icon in the header
 * opens them in a right-hand drawer. Wider screens keep the side panel; phones keep the block
 * at the end of the dashboard. Rendered only in v2 by the dashboard layout.
 */
export function RecentActionsDrawer() {
  const t = useTranslations("audit");

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="hidden h-10 w-10 md:inline-flex xl:hidden"
          aria-label={t("recentActions")}
          title={t("recentActions")}
        >
          <History className="size-4" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto p-4 sm:max-w-sm">
        <SheetHeader className="p-0">
          <SheetTitle className="sr-only">{t("recentActions")}</SheetTitle>
        </SheetHeader>
        <RecentActions />
      </SheetContent>
    </Sheet>
  );
}
