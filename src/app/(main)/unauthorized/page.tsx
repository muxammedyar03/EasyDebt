import Link from "next/link";
import { useTranslations } from "next-intl";

import { Lock } from "lucide-react";

export default function UnauthorizedPage() {
  const t = useTranslations("unauthorized");
  return (
    <div className="bg-background flex min-h-dvh flex-col items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md text-center">
        <Lock className="text-primary mx-auto size-12" />
        <h1 className="mt-4 text-xl font-medium tracking-tight sm:text-2xl">{t("title")}</h1>
        <p className="text-muted-foreground mt-4">{t("description")}</p>
        <div className="mt-6">
          <Link
            href="/dashboard"
            className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring inline-flex items-center rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            prefetch={false}
          >
            {t("home")}
          </Link>
        </div>
      </div>
    </div>
  );
}
