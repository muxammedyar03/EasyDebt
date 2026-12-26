import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { APP_CONFIG } from "@/config/app-config";
import { defaultLocale, isAppLocale, LOCALE_COOKIE, type AppLocale } from "@/i18n/config";
import { getSession } from "@/lib/auth";
import { getPlanCatalog } from "@/lib/billing/plan-catalog";
import { isSelfRegistrationEnabled } from "@/lib/clients/registration";
import { isCurrency, type CurrencyCode } from "@/lib/shop-locale";

import { LANDING_CURRENCIES, LandingPage } from "./_landing/landing-page";

export const metadata: Metadata = {
  title: `${APP_CONFIG.name}: do'kon qarzlari hisobi`,
  description:
    "EasyDebt: do'kon va ulgurji savdo uchun qarzdorlar, qarzlar, to'lovlar va eslatmalar hisobi. 14 kun bepul.",
};

export default async function RootPage({ searchParams }: { searchParams: Promise<{ currency?: string }> }) {
  // Signed-in users go straight to their dashboard, as before.
  if (await getSession()) redirect("/dashboard/default");

  const store = await cookies();
  const cookieLocale = store.get(LOCALE_COOKIE)?.value;
  const locale: AppLocale = isAppLocale(cookieLocale) ? cookieLocale : defaultLocale;
  const requested = (await searchParams).currency;
  const currency: CurrencyCode = isCurrency(requested) && LANDING_CURRENCIES.includes(requested) ? requested : "UZS";

  return (
    <LandingPage
      locale={locale}
      currency={currency}
      registrationOpen={isSelfRegistrationEnabled()}
      plans={await getPlanCatalog()}
    />
  );
}
