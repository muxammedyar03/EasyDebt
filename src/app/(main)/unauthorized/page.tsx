import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Home, Lock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { permissionLabel } from "@/lib/security/permission-catalog";

export default async function UnauthorizedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = await getTranslations("unauthorized");
  const raw = (await searchParams).need;
  // Only known permission keys are shown; anything else in the address is ignored.
  const needed = permissionLabel(Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? ""));
  return (
    <div className="bg-background flex min-h-dvh flex-col items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md text-center">
        <Lock className="text-primary mx-auto size-12" />
        <h1 className="mt-4 text-xl font-medium tracking-tight sm:text-2xl">{t("title")}</h1>
        <p className="text-muted-foreground mt-4">
          {needed ? t("needPermission", { permission: needed }) : t("description")}
        </p>
        <div className="mt-6">
          <Button asChild>
            <Link href="/dashboard" prefetch={false}>
              <Home className="size-4" />
              {t("home")}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
