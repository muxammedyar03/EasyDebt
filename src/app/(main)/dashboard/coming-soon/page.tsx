export const dynamic = "force-dynamic";

import { useTranslations } from "next-intl";

export default function Page() {
  const t = useTranslations("comingSoon");
  return (
    <div className="flex h-full flex-col items-center justify-center space-y-2 text-center">
      <h1 className="text-2xl font-medium">{t("title")}</h1>
      <p className="text-muted-foreground max-w-md text-sm leading-6">{t("description")}</p>
    </div>
  );
}
