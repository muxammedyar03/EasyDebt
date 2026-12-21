import Image from "next/image";
import Link from "next/link";
import {
  BarChart3,
  Bell,
  Building2,
  Check,
  ExternalLink,
  Link2,
  Receipt,
  ShieldCheck,
  Star,
  Users,
  type LucideIcon,
} from "lucide-react";

import { LoginLocaleSwitch } from "@/app/(main)/auth/_components/login-locale-switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { APP_CONFIG } from "@/config/app-config";
import type { AppLocale } from "@/i18n/config";
import { PLAN_IDS, PLANS, TRIAL_DAYS } from "@/lib/billing/plans";
import { CURRENCIES, formatMoney, type CurrencyCode } from "@/lib/shop-locale";
import { cn } from "@/lib/utils";

import { LANDING_COPY } from "./landing-copy";

const FEATURE_ICONS: LucideIcon[] = [Users, Receipt, Bell, Star, Building2, BarChart3, Link2, ShieldCheck];

/** Currencies offered in the landing price switch. */
export const LANDING_CURRENCIES: CurrencyCode[] = ["UZS", "KZT", "RUB"];

type LandingPageProps = {
  locale: AppLocale;
  currency: CurrencyCode;
  registrationOpen: boolean;
};

export function LandingPage({ locale, currency, registrationOpen }: LandingPageProps) {
  const t = LANDING_COPY[locale];
  const startHref = registrationOpen ? "/auth/register" : "/auth/login";

  return (
    <div className="bg-background text-foreground min-h-screen">
      <header className="bg-background/80 sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <Image src="/images/edebt2.png" alt="" width={32} height={32} className="size-8 object-contain" />
            <span className="text-lg">{APP_CONFIG.name}</span>
          </Link>
          <nav className="text-muted-foreground hidden items-center gap-6 text-sm md:flex">
            <a href="#features" className="hover:text-foreground">
              {t.nav.features}
            </a>
            <a href="#audience" className="hover:text-foreground">
              {t.nav.audience}
            </a>
            <a href="#pricing" className="hover:text-foreground">
              {t.nav.pricing}
            </a>
            <a href="#demo" className="hover:text-foreground">
              {t.nav.demo}
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <LoginLocaleSwitch locale={locale} />
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/auth/login">{t.nav.login}</Link>
            </Button>
            {registrationOpen ? (
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link href="/auth/register">{t.nav.register}</Link>
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div className="space-y-6">
            <Badge variant="secondary" className="rounded-full px-3 py-1">
              {t.hero.badge}
            </Badge>
            <h1 className="text-4xl leading-tight font-semibold tracking-tight md:text-5xl">{t.hero.title}</h1>
            <p className="text-muted-foreground text-lg">{t.hero.subtitle}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href={startHref}>{t.hero.primary}</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href={APP_CONFIG.demoUrl} target="_blank" rel="noopener noreferrer">
                  {t.hero.secondary}
                  <ExternalLink className="ml-1 size-4" />
                </a>
              </Button>
            </div>
            <p className="text-muted-foreground text-sm">{t.hero.note}</p>
          </div>
          <div
            className="relative hidden aspect-[4/3] overflow-hidden rounded-3xl bg-cover bg-center md:block"
            style={{ backgroundImage: "url(/images/edebt.svg)" }}
            aria-hidden="true"
          >
            <div className="absolute inset-x-8 bottom-8 space-y-3 rounded-2xl bg-white/90 p-5 text-slate-900 shadow-xl dark:bg-slate-900/90 dark:text-slate-100">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Ali Valiyev</span>
                <Badge variant="destructive">{locale === "ru" ? "Просрочен" : "Muddati o'tgan"}</Badge>
              </div>
              <p className="text-2xl font-semibold">{formatMoney(1_250_000, "UZS")}</p>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div className="bg-primary h-full w-2/3" />
              </div>
            </div>
          </div>
        </section>

        <section id="audience" className="bg-muted/40 border-y">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <SectionTitle title={t.audience.title} subtitle={t.audience.subtitle} />
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {t.audience.items.map((item) => (
                <div key={item.title} className="bg-background rounded-2xl border p-5">
                  <h3 className="font-medium">{item.title}</h3>
                  <p className="text-muted-foreground mt-2 text-sm">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl px-4 py-16">
          <SectionTitle title={t.features.title} subtitle={t.features.subtitle} />
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {t.features.items.map((item, i) => {
              const Icon = FEATURE_ICONS[i % FEATURE_ICONS.length];
              return (
                <div key={item.title} className="space-y-2">
                  <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-xl">
                    <Icon className="size-5" />
                  </div>
                  <h3 className="font-medium">{item.title}</h3>
                  <p className="text-muted-foreground text-sm">{item.text}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section id="pricing" className="bg-muted/40 border-y">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <SectionTitle title={t.pricing.title} subtitle={t.pricing.subtitle} />
            <div className="mt-6 flex items-center justify-center gap-2 text-sm">
              <span className="text-muted-foreground">{t.pricing.currency}:</span>
              {LANDING_CURRENCIES.map((code) => (
                <Link
                  key={code}
                  href={`/?currency=${code}#pricing`}
                  scroll={false}
                  className={cn(
                    "rounded-full border px-3 py-1",
                    code === currency ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted",
                  )}
                  aria-current={code === currency ? "true" : undefined}
                >
                  {CURRENCIES[code].label}
                </Link>
              ))}
            </div>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {PLAN_IDS.map((id) => {
                const plan = PLANS[id];
                const name = t.pricing.plans[id];
                return (
                  <div
                    key={id}
                    className={cn(
                      "bg-background flex flex-col rounded-2xl border p-6",
                      plan.highlighted && "border-primary shadow-lg",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold">{name.name}</h3>
                      {plan.highlighted ? <Badge>{t.pricing.popular}</Badge> : null}
                    </div>
                    <p className="text-muted-foreground mt-1 text-sm">{name.text}</p>
                    <p className="mt-6">
                      <span className="text-3xl font-semibold">
                        {formatMoney(plan.monthlyPrice[currency], currency)}
                      </span>
                      <span className="text-muted-foreground text-sm"> {t.pricing.perMonth}</span>
                    </p>
                    <ul className="mt-6 flex-1 space-y-2 text-sm">
                      {[
                        t.pricing.users(plan.limits.maxUsers),
                        t.pricing.debtors(plan.limits.maxDebtors),
                        t.pricing.everything,
                        t.pricing.yearly,
                      ].map((line) => (
                        <li key={line} className="flex items-start gap-2">
                          <Check className="text-primary mt-0.5 size-4 shrink-0" />
                          {line}
                        </li>
                      ))}
                    </ul>
                    <Button asChild className="mt-6" variant={plan.highlighted ? "default" : "outline"}>
                      <Link href={startHref}>{t.pricing.cta}</Link>
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section id="demo" className="mx-auto max-w-6xl px-4 py-16">
          <div className="bg-primary text-primary-foreground flex flex-col items-start justify-between gap-6 rounded-3xl p-8 md:flex-row md:items-center md:p-12">
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold">{t.demo.title}</h2>
              <p className="opacity-90">{t.demo.text}</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" variant="secondary">
                <a href={APP_CONFIG.demoUrl} target="_blank" rel="noopener noreferrer">
                  {t.demo.cta}
                  <ExternalLink className="ml-1 size-4" />
                </a>
              </Button>
              {registrationOpen ? (
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="text-primary-foreground border-primary-foreground/40 bg-transparent"
                >
                  <Link href="/auth/register">{t.hero.primary}</Link>
                </Button>
              ) : null}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-4 pb-16">
          <h2 className="text-center text-2xl font-semibold">{t.faq.title}</h2>
          <div className="mt-8 divide-y rounded-2xl border">
            {t.faq.items.map((item) => (
              <details key={item.q} className="group p-5">
                <summary className="cursor-pointer list-none font-medium">{item.q}</summary>
                <p className="text-muted-foreground mt-2 text-sm">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm sm:flex-row">
          <span>
            {APP_CONFIG.copyright} {t.footer.tagline}
          </span>
          <div className="flex items-center gap-4">
            <span className="sm:hidden">
              <LoginLocaleSwitch locale={locale} />
            </span>
            <span>{`${TRIAL_DAYS} ${locale === "ru" ? "дней бесплатно" : "kun bepul"}`}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h2 className="text-3xl font-semibold tracking-tight">{title}</h2>
      <p className="text-muted-foreground mt-3">{subtitle}</p>
    </div>
  );
}
