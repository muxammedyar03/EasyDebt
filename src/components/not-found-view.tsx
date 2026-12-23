"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Home, SearchX } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Shared 404 body, used inside and outside the dashboard. */
export function NotFoundView({ fullHeight = false }: { fullHeight?: boolean }) {
  const t = useTranslations("notFound");
  return (
    <div
      className={`flex flex-col items-center justify-center space-y-3 px-4 text-center ${fullHeight ? "h-dvh" : "min-h-[60vh]"}`}
    >
      <SearchX className="text-muted-foreground size-12" aria-hidden />
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="text-muted-foreground max-w-md">{t("description")}</p>
      <Button asChild>
        <Link replace href="/dashboard">
          <Home className="size-4" />
          {t("home")}
        </Link>
      </Button>
    </div>
  );
}
