"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { AppLocale } from "@/i18n/config";
import { TRIAL_DAYS } from "@/lib/billing/plans";
import { CURRENCIES, CURRENCY_CODES, type CurrencyCode } from "@/lib/shop-locale";
import { registerSchema } from "@/lib/validation/register";

const copy = {
  ru: {
    shopName: "Название магазина",
    shopNamePlaceholder: "Например: Магазин «Барака»",
    firstName: "Имя",
    lastName: "Фамилия",
    phone: "Телефон",
    phonePlaceholder: "+998 90 123 45 67",
    currency: "Валюта магазина",
    username: "Логин",
    usernamePlaceholder: "Латинские буквы и цифры",
    password: "Пароль",
    passwordPlaceholder: "Не менее 8 символов",
    showPassword: "Показать пароль",
    hidePassword: "Скрыть пароль",
    submit: "Создать магазин",
    submitting: "Создаём...",
    trialNote: `Первые ${TRIAL_DAYS} дней бесплатно, карта не нужна.`,
    success: "Магазин создан. Добро пожаловать!",
    errors: {
      shopNameMin: "Название не короче 2 символов.",
      firstNameRequired: "Введите имя.",
      phoneInvalid: "Введите номер телефона, например +998 90 123 45 67.",
      usernameMin: "Логин не короче 3 символов.",
      usernameInvalid: "Только латинские буквы, цифры и знаки _ . -",
      usernameTaken: "Этот логин уже занят.",
      passwordMin: "Пароль не короче 8 символов.",
      tooManyAttempts: "Слишком много попыток. Попробуйте через 15 минут.",
      registrationClosed: "Регистрация временно закрыта. Свяжитесь с нами.",
      invalid: "Проверьте введённые данные.",
      serverError: "Не удалось создать магазин. Попробуйте ещё раз.",
    },
  },
  uz: {
    shopName: "Magazin nomi",
    shopNamePlaceholder: "Masalan: «Baraka» do'koni",
    firstName: "Ism",
    lastName: "Familiya",
    phone: "Telefon",
    phonePlaceholder: "+998 90 123 45 67",
    currency: "Magazin valyutasi",
    username: "Login",
    usernamePlaceholder: "Lotin harflari va raqamlar",
    password: "Parol",
    passwordPlaceholder: "Kamida 8 ta belgi",
    showPassword: "Parolni ko'rsatish",
    hidePassword: "Parolni yashirish",
    submit: "Magazin yaratish",
    submitting: "Yaratilmoqda...",
    trialNote: `Dastlabki ${TRIAL_DAYS} kun bepul, karta kerak emas.`,
    success: "Magazin yaratildi. Xush kelibsiz!",
    errors: {
      shopNameMin: "Nom kamida 2 ta belgidan iborat bo'lsin.",
      firstNameRequired: "Ismingizni kiriting.",
      phoneInvalid: "Telefon raqamini kiriting, masalan +998 90 123 45 67.",
      usernameMin: "Login kamida 3 ta belgidan iborat bo'lsin.",
      usernameInvalid: "Faqat lotin harflari, raqamlar va _ . - belgilari.",
      usernameTaken: "Bu login band.",
      passwordMin: "Parol kamida 8 ta belgidan iborat bo'lsin.",
      tooManyAttempts: "Urinishlar ko'p bo'ldi. 15 daqiqadan keyin qayta urinib ko'ring.",
      registrationClosed: "Ro'yxatdan o'tish vaqtincha yopiq. Biz bilan bog'laning.",
      invalid: "Kiritilgan ma'lumotlarni tekshiring.",
      serverError: "Magazin yaratilmadi. Qayta urinib ko'ring.",
    },
  },
} as const;

type ErrorKey = keyof (typeof copy)["uz"]["errors"];
type FieldName = "shopName" | "firstName" | "lastName" | "phone" | "username" | "password" | "currency";

const DEFAULT_CURRENCY_BY_LOCALE: Record<AppLocale, CurrencyCode> = { uz: "UZS", ru: "UZS" };

export function RegisterForm({ locale }: { locale: AppLocale }) {
  const router = useRouter();
  const text = copy[locale];
  const [values, setValues] = useState({
    shopName: "",
    firstName: "",
    lastName: "",
    phone: "",
    username: "",
    password: "",
    currency: DEFAULT_CURRENCY_BY_LOCALE[locale] as CurrencyCode,
    website: "",
  });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const errorText = (key: string | undefined) =>
    key && key in text.errors ? text.errors[key as ErrorKey] : text.errors.invalid;

  const set = (name: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((prev) => ({ ...prev, [name]: e.target.value }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      const next: Partial<Record<FieldName, string>> = {};
      for (const issue of parsed.error.errors) {
        const field = issue.path[0] as FieldName;
        if (!next[field]) next[field] = errorText(issue.message);
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = errorText(result.error);
        if (result.field) setErrors({ [result.field as FieldName]: message });
        toast.error(message);
        return;
      }
      toast.success(text.success);
      router.push(result.redirectTo || "/dashboard/default");
      router.refresh();
    } catch {
      toast.error(text.errors.serverError);
    } finally {
      setIsLoading(false);
    }
  };

  const field = (
    name: Exclude<FieldName, "currency" | "password">,
    label: string,
    props: React.ComponentProps<typeof Input> = {},
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={`register-${name}`}>{label}</Label>
      <Input
        id={`register-${name}`}
        value={values[name]}
        onChange={set(name)}
        aria-invalid={Boolean(errors[name])}
        className="h-9 rounded-xl text-base md:text-base"
        {...props}
      />
      {errors[name] ? <p className="text-destructive text-sm">{errors[name]}</p> : null}
    </div>
  );

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {field("shopName", text.shopName, { placeholder: text.shopNamePlaceholder, autoComplete: "organization" })}
      <div className="grid grid-cols-2 gap-3">
        {field("firstName", text.firstName, { autoComplete: "given-name" })}
        {field("lastName", text.lastName, { autoComplete: "family-name" })}
      </div>
      {field("phone", text.phone, { type: "tel", placeholder: text.phonePlaceholder, autoComplete: "tel" })}
      <div className="space-y-1.5">
        <Label htmlFor="register-currency">{text.currency}</Label>
        <Select
          value={values.currency}
          onValueChange={(value) => setValues((prev) => ({ ...prev, currency: value as CurrencyCode }))}
        >
          <SelectTrigger id="register-currency" className="h-9 w-full rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CURRENCY_CODES.map((code) => (
              <SelectItem key={code} value={code}>
                {CURRENCIES[code].name[locale]} ({CURRENCIES[code].label})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {field("username", text.username, { placeholder: text.usernamePlaceholder, autoComplete: "username" })}
      <div className="space-y-1.5">
        <Label htmlFor="register-password">{text.password}</Label>
        <div className="relative">
          <Input
            id="register-password"
            type={showPassword ? "text" : "password"}
            value={values.password}
            onChange={set("password")}
            placeholder={text.passwordPlaceholder}
            autoComplete="new-password"
            aria-invalid={Boolean(errors.password)}
            className="h-9 rounded-xl pr-11 text-base md:text-base"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground absolute top-1/2 right-1.5 size-9 -translate-y-1/2"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? text.hidePassword : text.showPassword}
          >
            {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </Button>
        </div>
        {errors.password ? <p className="text-destructive text-sm">{errors.password}</p> : null}
      </div>
      {/* Honeypot for bots: hidden from people and screen readers. */}
      <input
        type="text"
        name="website"
        value={values.website}
        onChange={set("website")}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
      />
      <Button className="h-9 w-full rounded-xl text-base" type="submit" disabled={isLoading}>
        {isLoading ? text.submitting : text.submit}
      </Button>
      <p className="text-muted-foreground text-center text-xs">{text.trialNote}</p>
    </form>
  );
}
