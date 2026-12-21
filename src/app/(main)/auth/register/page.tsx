import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { APP_CONFIG } from "@/config/app-config";
import { isAppLocale, LOCALE_COOKIE, type AppLocale } from "@/i18n/config";
import { getSession } from "@/lib/auth";
import { isSelfRegistrationEnabled } from "@/lib/clients/registration";

import { LoginLocaleSwitch } from "../_components/login-locale-switch";
import { RegisterForm } from "../_components/register-form";

const copy = {
  ru: {
    title: "Регистрация магазина",
    subtitle: "Создайте магазин и сразу начните вести долги.",
    haveAccount: "Уже есть аккаунт?",
    login: "Войти",
    closedTitle: "Регистрация временно закрыта",
    closedText: "Чтобы подключить магазин, свяжитесь с нами.",
    home: "На главную",
  },
  uz: {
    title: "Magazinni ro'yxatdan o'tkazish",
    subtitle: "Magazin yarating va qarzlarni darhol yuritishni boshlang.",
    haveAccount: "Hisobingiz bormi?",
    login: "Kirish",
    closedTitle: "Ro'yxatdan o'tish vaqtincha yopiq",
    closedText: "Magazinni ulash uchun biz bilan bog'laning.",
    home: "Bosh sahifaga",
  },
} as const;

export const metadata = { title: `${APP_CONFIG.name}: ro'yxatdan o'tish` };

export default async function RegisterPage() {
  const session = await getSession();
  if (session) redirect("/dashboard/default");

  const store = await cookies();
  const cookieLocale = store.get(LOCALE_COOKIE)?.value;
  const locale: AppLocale = isAppLocale(cookieLocale) ? cookieLocale : "uz";
  const text = copy[locale];
  const open = isSelfRegistrationEnabled();

  return (
    <div className="flex w-full flex-col overflow-y-auto">
      <div className="mx-auto flex w-full flex-1 flex-col justify-center space-y-6 px-4 py-10 sm:w-[400px] sm:px-0">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-medium">{open ? text.title : text.closedTitle}</h1>
          <p className="text-muted-foreground text-sm">{open ? text.subtitle : text.closedText}</p>
        </div>
        {open ? <RegisterForm key={locale} locale={locale} /> : null}
        <p className="text-muted-foreground text-center text-sm">
          {text.haveAccount}{" "}
          <Link href="/auth/login" className="text-primary font-medium hover:underline">
            {text.login}
          </Link>
          {" · "}
          <Link href="/" className="hover:text-foreground hover:underline">
            {text.home}
          </Link>
        </p>
      </div>
      <div className="flex w-full justify-between px-10 pb-5">
        <div className="text-sm">{APP_CONFIG.copyright}</div>
        <LoginLocaleSwitch locale={locale} />
      </div>
    </div>
  );
}
