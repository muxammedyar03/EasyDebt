import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  HardHat,
  Pill,
  ShieldCheck,
  ShoppingBasket,
  Star,
  TrendingUp,
  TriangleAlert,
  Truck,
  type LucideIcon,
} from "lucide-react";

import { LoginLocaleSwitch } from "@/app/(main)/auth/_components/login-locale-switch";
import { Button } from "@/components/ui/button";
import { APP_CONFIG } from "@/config/app-config";
import type { AppLocale } from "@/i18n/config";
import { isPlanActive, PLAN_IDS, PLANS, TRIAL_DAYS, type PlanCatalog } from "@/lib/billing/plans";
import { CURRENCIES, formatMoney, type CurrencyCode } from "@/lib/shop-locale";
import { cn } from "@/lib/utils";

import { LANDING_COPY } from "./landing-copy";

const AUDIENCE_ICONS: LucideIcon[] = [ShoppingBasket, Truck, HardHat, Pill];

/** Bento layout: how many of the 4 columns each feature card spans on large screens. */
const FEATURE_SPANS = ["lg:col-span-2", "lg:col-span-2", "", "", "lg:col-span-2", "lg:col-span-2", "", ""];

/** Currencies offered in the landing price switch. */
export const LANDING_CURRENCIES: CurrencyCode[] = ["UZS", "KZT", "RUB"];

const ACCENT_GRADIENT = "bg-gradient-to-br from-lime-300 via-lime-200 to-teal-300";
const PRIMARY_BTN = "rounded-full bg-lime-300 font-medium text-neutral-950 hover:bg-lime-200";
const GHOST_BTN =
  "rounded-full border-white/15 bg-transparent font-medium text-white hover:bg-white/10 hover:text-white";

type LandingPageProps = {
  locale: AppLocale;
  currency: CurrencyCode;
  registrationOpen: boolean;
  /** Plans as the super admin set them (defaults when left out). */
  plans?: PlanCatalog;
};

export function LandingPage({ locale, currency, registrationOpen, plans = PLANS }: LandingPageProps) {
  const t = LANDING_COPY[locale];
  const startHref = registrationOpen ? "/auth/register" : "/auth/login";
  const stats = [`${TRIAL_DAYS}`, "2", `${LANDING_CURRENCIES.length}`];

  return (
    <div className="dark min-h-screen bg-neutral-950 text-neutral-50">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-neutral-950/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <Image src="/images/edebt2.png" alt="" width={32} height={32} className="size-8 object-contain" />
            <span className="text-lg">{APP_CONFIG.name}</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-neutral-400 md:flex">
            {[
              ["#features", t.nav.features],
              ["#audience", t.nav.audience],
              ["#pricing", t.nav.pricing],
              ["#demo", t.nav.demo],
            ].map(([href, label]) => (
              <a key={href} href={href} className="transition-colors hover:text-white">
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <LoginLocaleSwitch locale={locale} />
            </div>
            <Button asChild variant="ghost" size="sm" className="rounded-full text-white hover:bg-white/10">
              <Link href="/auth/login">{t.nav.login}</Link>
            </Button>
            {registrationOpen ? (
              <Button asChild size="sm" className={cn(PRIMARY_BTN, "hidden sm:inline-flex")}>
                <Link href="/auth/register">{t.nav.register}</Link>
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-4 pt-16 pb-20 lg:grid-cols-[1.05fr_0.95fr] lg:pt-24 lg:pb-28">
          <div className="space-y-7">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm text-neutral-300">
              <span className="size-1.5 rounded-full bg-lime-300" />
              {t.hero.badge}
            </p>
            <h1 className="text-4xl leading-[1.1] font-semibold tracking-tight text-balance md:text-6xl">
              {t.hero.title} <span className="text-lime-300">{t.hero.titleAccent}</span>
            </h1>
            <p className="max-w-xl text-lg text-neutral-400">{t.hero.subtitle}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className={PRIMARY_BTN}>
                <Link href={startHref}>
                  {t.hero.primary}
                  <ArrowRight className="ml-1 size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className={GHOST_BTN}>
                <a href={APP_CONFIG.demoUrl} target="_blank" rel="noopener noreferrer">
                  {t.hero.secondary}
                  <ExternalLink className="ml-1 size-4" />
                </a>
              </Button>
            </div>
            <p className="text-sm text-neutral-500">{t.hero.note}</p>
            <dl className="grid max-w-md grid-cols-3 gap-4 border-t border-white/10 pt-6">
              {stats.map((value, i) => (
                <div key={t.hero.statLabels[i]}>
                  <dt className="text-2xl font-semibold">{value}</dt>
                  <dd className="mt-1 text-xs text-neutral-500">{t.hero.statLabels[i]}</dd>
                </div>
              ))}
            </dl>
          </div>

          <HeroCard locale={locale} />
        </section>

        {/* Audience */}
        <section id="audience" className="border-y border-white/10">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">{t.audience.title}</h2>
              <p className="mt-4 max-w-sm text-neutral-400">{t.audience.subtitle}</p>
              <Button asChild size="lg" className={cn(PRIMARY_BTN, "mt-8")}>
                <Link href={startHref}>
                  {t.hero.primary}
                  <ArrowRight className="ml-1 size-4" />
                </Link>
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {t.audience.items.map((item, i) => {
                const Icon = AUDIENCE_ICONS[i % AUDIENCE_ICONS.length];
                return (
                  <div
                    key={item.title}
                    className={cn(
                      "rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.01] p-6 transition-colors hover:border-lime-300/40",
                      i % 2 === 1 && "sm:mt-8",
                    )}
                  >
                    <div className="flex size-12 items-center justify-center rounded-2xl bg-lime-300 text-neutral-950">
                      <Icon className="size-6" />
                    </div>
                    <h3 className="mt-10 text-lg font-medium">{item.title}</h3>
                    <p className="mt-2 text-sm text-neutral-400">{item.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-20">
          <SectionTitle title={t.features.title} subtitle={t.features.subtitle} />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {t.features.items.map((item, i) => (
              <div
                key={item.title}
                className={cn(
                  "flex flex-col rounded-3xl border border-white/10 bg-white/[0.03] p-3 transition-colors hover:border-lime-300/40",
                  FEATURE_SPANS[i],
                )}
              >
                <div
                  className="flex h-44 items-center justify-center overflow-hidden rounded-2xl border border-white/5 bg-neutral-900/70 p-4"
                  aria-hidden="true"
                >
                  <FeatureVisual index={i} locale={locale} />
                </div>
                <div className="px-3 pt-5 pb-3">
                  <h3 className="font-medium text-white">{item.title}</h3>
                  <p className="mt-2 text-sm text-neutral-400">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="border-y border-white/10">
          <div className="mx-auto max-w-6xl px-4 py-20">
            <SectionTitle title={t.pricing.title} subtitle={t.pricing.subtitle} />
            <div className="mt-8 flex items-center justify-center gap-2 text-sm">
              <span className="text-neutral-500">{t.pricing.currency}:</span>
              {LANDING_CURRENCIES.map((code) => (
                <Link
                  key={code}
                  href={`/?currency=${code}#pricing`}
                  scroll={false}
                  className={cn(
                    "rounded-full border px-3 py-1 transition-colors",
                    code === currency
                      ? "border-lime-300 bg-lime-300 font-medium text-neutral-950"
                      : "border-white/15 text-neutral-300 hover:bg-white/10",
                  )}
                  aria-current={code === currency ? "true" : undefined}
                >
                  {CURRENCIES[code].label}
                </Link>
              ))}
            </div>
            <div className="mt-12 grid items-stretch gap-6 md:grid-cols-3">
              {PLAN_IDS.filter((id) => isPlanActive(plans[id])).map((id) => {
                const plan = plans[id];
                const name = t.pricing.plans[id];
                const hot = Boolean(plan.highlighted);
                return (
                  <div
                    key={id}
                    className={cn(
                      "flex flex-col rounded-3xl border p-7",
                      hot
                        ? cn(ACCENT_GRADIENT, "border-transparent text-neutral-950")
                        : "border-white/10 bg-white/[0.03]",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold">{name.name}</h3>
                      {hot ? (
                        <span className="rounded-full bg-neutral-950 px-2.5 py-0.5 text-xs font-medium text-lime-300">
                          {t.pricing.popular}
                        </span>
                      ) : null}
                    </div>
                    <p className={cn("mt-1 text-sm", hot ? "text-neutral-800" : "text-neutral-400")}>{name.text}</p>
                    <p className="mt-6">
                      <span className="text-3xl font-semibold">
                        {formatMoney(plan.monthlyPrice[currency], currency)}
                      </span>
                      <span className={cn("text-sm", hot ? "text-neutral-800" : "text-neutral-500")}>
                        {" "}
                        {t.pricing.perMonth}
                      </span>
                    </p>
                    <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                      {[
                        t.pricing.shops(plan.limits.maxShops),
                        t.pricing.users(plan.limits.maxUsers),
                        t.pricing.debtors(plan.limits.maxDebtors),
                        t.pricing.everything,
                        t.pricing.yearly,
                      ].map((line) => (
                        <li key={line} className="flex items-start gap-2">
                          <Check className={cn("mt-0.5 size-4 shrink-0", hot ? "text-neutral-950" : "text-lime-300")} />
                          {line}
                        </li>
                      ))}
                    </ul>
                    <Button
                      asChild
                      className={cn(
                        "mt-8 rounded-full font-medium",
                        hot
                          ? "bg-neutral-950 text-white hover:bg-neutral-800"
                          : "border border-white/15 bg-transparent text-white hover:bg-white/10",
                      )}
                    >
                      <Link href={startHref}>{t.pricing.cta}</Link>
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Demo CTA */}
        <section id="demo" className="mx-auto max-w-6xl px-4 py-20">
          <div
            className={cn(
              ACCENT_GRADIENT,
              "flex flex-col items-start justify-between gap-8 rounded-3xl p-8 text-neutral-950 md:flex-row md:items-center md:p-12",
            )}
          >
            <div className="max-w-xl space-y-2">
              <h2 className="text-3xl font-semibold tracking-tight">{t.demo.title}</h2>
              <p className="text-neutral-800">{t.demo.text}</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                asChild
                size="lg"
                className="rounded-full bg-neutral-950 font-medium text-white hover:bg-neutral-800"
              >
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
                  className="rounded-full border-neutral-950/30 bg-transparent font-medium text-neutral-950 hover:bg-neutral-950/10 hover:text-neutral-950"
                >
                  <Link href="/auth/register">{t.hero.primary}</Link>
                </Button>
              ) : null}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl px-4 pb-20">
          <h2 className="text-center text-3xl font-semibold tracking-tight">{t.faq.title}</h2>
          <div className="mt-10 divide-y divide-white/10 rounded-2xl border border-white/10">
            {t.faq.items.map((item) => (
              <details key={item.q} className="group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {item.q}
                  <ChevronDown className="size-4 shrink-0 text-neutral-500 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-sm text-neutral-400">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-neutral-500 sm:flex-row">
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

/** Decorative product preview: a debtor list with sample data (not real). */
function HeroCard({ locale }: { locale: AppLocale }) {
  const c = LANDING_COPY[locale].hero.card;
  const rows = [
    { name: c.names[0], status: c.overdue, amount: formatMoney(1_250_000, "UZS"), Icon: TriangleAlert },
    { name: c.names[1], status: c.dueToday, amount: formatMoney(480_000, "UZS"), Icon: Clock },
    { name: c.names[2], status: c.paid, amount: `+${formatMoney(2_300_000, "UZS")}`, Icon: Check },
  ];

  return (
    <div
      className={cn(ACCENT_GRADIENT, "relative mx-auto w-full max-w-md rounded-3xl p-5 text-neutral-950 shadow-2xl")}
      aria-hidden="true"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-neutral-800">{c.title}</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight">{formatMoney(1_730_000, "UZS")}</p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-white/60 px-3 py-1 text-xs font-medium">
          <span className="size-1.5 rounded-full bg-emerald-600" />
          {c.live}
        </span>
      </div>

      <ul className="mt-5 divide-y divide-neutral-950/10 rounded-2xl bg-white/35 px-4 backdrop-blur">
        {rows.map(({ name, status, amount, Icon }) => (
          <li key={name} className="flex items-center gap-3 py-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-lime-300">
              <Icon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{name}</span>
              <span className="block text-xs text-neutral-700">{status}</span>
            </span>
            <span className="text-sm font-semibold tabular-nums">{amount}</span>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
        <span className="flex size-9 items-center justify-center rounded-xl bg-neutral-950 text-lime-300">
          <TrendingUp className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">{c.collected}</span>
          <span className="block text-xs text-neutral-500">{c.collectedNote}</span>
        </span>
        <span className="text-lg font-semibold text-emerald-700 tabular-nums">+12.4%</span>
      </div>
    </div>
  );
}

/** Small decorative UI mockups shown at the top of each feature card (sample data, not real). */
function FeatureVisual({ index, locale }: { index: number; locale: AppLocale }) {
  const copy = LANDING_COPY[locale];
  const v = copy.features.visual;
  const [person, second] = copy.hero.card.names;
  const initials = person
    .split(" ")
    .map((w) => w[0])
    .join("");

  switch (index) {
    case 0:
      return (
        <div className="w-full max-w-xs space-y-3 rounded-xl border border-white/10 bg-neutral-900 p-4">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-lime-300 text-xs font-semibold text-neutral-950">
              {initials}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{person}</span>
              <span className="block text-xs text-neutral-500">{formatMoney(1_250_000, "UZS")}</span>
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-[65%] rounded-full bg-lime-300" />
          </div>
          <p className="text-xs text-neutral-400">{v.debtorPaid}</p>
        </div>
      );
    case 1:
      return (
        <div className="flex w-full max-w-sm items-center gap-4">
          <div className="flex flex-col gap-2">
            {[v.cash, "Click", v.card].map((m, i) => (
              <span
                key={m}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs",
                  i === 1
                    ? "border-lime-300 bg-lime-300 font-medium text-neutral-950"
                    : "border-white/15 text-neutral-300",
                )}
              >
                {m}
              </span>
            ))}
          </div>
          <div className="flex-1 space-y-2 rounded-xl border border-dashed border-white/20 bg-white/[0.04] p-3">
            <p className="text-xs text-neutral-400">{v.receipt} №1042</p>
            <div className="h-1.5 w-full rounded bg-white/10" />
            <div className="h-1.5 w-2/3 rounded bg-white/10" />
            <p className="pt-1 text-right text-sm font-semibold text-lime-300">+{formatMoney(300_000, "UZS")}</p>
          </div>
        </div>
      );
    case 2:
      return (
        <div className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-neutral-900 p-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-lime-300 text-neutral-950">
            <Bell className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-medium">{v.reminder}</span>
            <span className="block text-xs text-neutral-500">
              {second.split(" ")[0]}: {v.reminderText}
            </span>
          </span>
        </div>
      );
    case 3:
      return (
        <div className="space-y-3 text-center">
          <div className="flex justify-center gap-1">
            {[0, 1, 2, 3, 4].map((n) => (
              <Star key={n} className={cn("size-5", n < 4 ? "fill-lime-300 text-lime-300" : "text-neutral-600")} />
            ))}
          </div>
          <p className="text-xs text-neutral-400">{v.rating}</p>
        </div>
      );
    case 4:
      return (
        <div className="w-full max-w-sm space-y-3">
          {[
            [v.supplier, 4_800_000, "w-3/4"],
            [`${v.supplier} 2`, 1_900_000, "w-1/3"],
          ].map(([name, amount, width]) => (
            <div key={name as string} className="space-y-1.5 rounded-xl border border-white/10 bg-neutral-900 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-neutral-300">{name}</span>
                <span className="font-medium">{formatMoney(amount as number, "UZS")}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className={cn("h-full rounded-full bg-lime-300", width as string)} />
              </div>
            </div>
          ))}
        </div>
      );
    case 5:
      return (
        <div className="w-full max-w-sm">
          <p className="mb-3 text-xs text-neutral-400">{v.weekly}</p>
          <div className="flex h-20 items-end gap-2">
            {WEEK_BARS.map((bar) => (
              <div
                key={bar.id}
                style={{ height: `${bar.h}%` }}
                className={cn("flex-1 rounded-t-md", bar.hot ? "bg-lime-300" : "bg-white/15")}
              />
            ))}
          </div>
        </div>
      );
    case 6:
      return (
        <div className="grid size-24 grid-cols-9 gap-[3px] rounded-xl bg-white p-2">
          {QR_CELLS.map((cell) => (
            <span key={cell.id} className={cn("rounded-[1px]", cell.on ? "bg-neutral-950" : "bg-transparent")} />
          ))}
        </div>
      );
    default:
      return (
        <div className="w-full max-w-xs space-y-2 rounded-xl border border-white/10 bg-neutral-900 p-3">
          <div className="flex items-center gap-2 text-xs text-neutral-300">
            <ShieldCheck className="size-4 text-lime-300" />
            {v.seller}
          </div>
          {[
            [v.permAdd, true],
            [v.permDelete, false],
          ].map(([label, on]) => (
            <div key={label as string} className="flex items-center justify-between text-xs">
              <span className="text-neutral-400">{label}</span>
              <span className={cn("flex h-5 w-9 items-center rounded-full p-0.5", on ? "bg-lime-300" : "bg-white/15")}>
                <span className={cn("size-4 rounded-full bg-neutral-950", on ? "ml-auto" : "bg-neutral-400")} />
              </span>
            </div>
          ))}
        </div>
      );
  }
}

const WEEK_BARS = [
  { id: "mon", h: 40 },
  { id: "tue", h: 65 },
  { id: "wed", h: 50 },
  { id: "thu", h: 80 },
  { id: "fri", h: 60 },
  { id: "sat", h: 95, hot: true },
  { id: "sun", h: 72 },
];

const QR_PATTERN = [
  "111010111",
  "101110101",
  "111011111",
  "000101000",
  "110011011",
  "011100110",
  "111001010",
  "101110111",
  "111010011",
];

const QR_CELLS = QR_PATTERN.flatMap((row, r) =>
  row.split("").map((cell, c) => ({ id: `r${r}c${c}`, on: cell === "1" })),
);

function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h2 className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">{title}</h2>
      <p className="mt-3 text-neutral-400">{subtitle}</p>
    </div>
  );
}
