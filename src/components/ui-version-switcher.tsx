"use client";

import { useTransition } from "react";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { setValueToCookie } from "@/server/server-actions";
import { UI_VERSION_COOKIE, type UiVersion } from "@/types/preferences/ui-version";

/**
 * Lets a user opt in to the redesigned UI (and go back) without a deploy.
 * The choice is a cookie, so it is per browser/device and applies on the next render.
 */
export function UiVersionSwitcher({ current, className }: { current: UiVersion; className?: string }) {
  const t = useTranslations("uiVersion");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const next: UiVersion = current === "v2" ? "classic" : "v2";

  const onClick = () =>
    startTransition(async () => {
      await setValueToCookie(UI_VERSION_COOKIE, next);
      router.refresh();
    });

  const label = current === "v2" ? t("backToClassic") : t("tryNew");

  // Icon-only under sm so the header keeps room on phones; the label stays in aria-label.
  return (
    <Button
      variant="outline"
      className={cn("h-10 gap-2", className)}
      onClick={onClick}
      disabled={pending}
      aria-label={label}
      title={label}
    >
      <Sparkles className="size-4" aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
    </Button>
  );
}
