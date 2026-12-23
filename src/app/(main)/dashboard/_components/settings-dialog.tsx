"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Banknote, Clock, Globe, ImagePlus, Receipt, Store, Trash2, Wallet, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { STORE_NAME_MAX_LENGTH, STORE_NAME_SETTING_KEY } from "@/lib/store-name";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useShopLocale } from "@/lib/shop-locale-context";
import {
  CURRENCIES,
  CURRENCY_CODES,
  CURRENCY_SETTING_KEY,
  TIME_ZONES,
  TIME_ZONE_SETTING_KEY,
  timeZoneOffsetLabel,
} from "@/lib/shop-locale";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  COUNTRIES,
  COUNTRY_CODES,
  COUNTRY_SETTING_KEY,
  formatPhone,
  isValidShopProfileValue,
  PAYMENT_DETAILS_MAX,
  PAYMENT_DETAILS_SETTING_KEY,
  PAYMENT_LINK_SETTING_KEY,
  PAYMENT_METHODS,
  PAYMENT_METHODS_SETTING_KEY,
  phonePlaceholder,
  RECEIPT_FOOTER_MAX,
  RECEIPT_FOOTER_SETTING_KEY,
  RECEIPT_LOGO_MAX_CHARS,
  RECEIPT_LOGO_SETTING_KEY,
  SHOP_PHONE_SETTING_KEY,
  shopProfileFromRows,
  type CountryCode,
  type ShopProfile,
} from "@/lib/shop-profile";

type SectionId = "shop" | "debts" | "region" | "payments" | "receipt";

const SECTIONS: { id: SectionId; icon: LucideIcon }[] = [
  { id: "shop", icon: Store },
  { id: "debts", icon: Clock },
  { id: "region", icon: Globe },
  { id: "payments", icon: Wallet },
  { id: "receipt", icon: Receipt },
];

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p className="text-muted-foreground text-xs leading-relaxed">{hint}</p> : null}
    </div>
  );
}

function FieldsSkeleton({ rows }: { rows: number }) {
  return (
    <div className="space-y-5">
      {Array.from({ length: rows }, (_, n) => `skeleton-${n}`).map((key) => (
        <div key={key} className="space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
    </div>
  );
}

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialDebtLimit: number;
  initialOverdueDays: number;
  initialStoreName: string;
}

export function SettingsDialog({
  open,
  onOpenChange,
  initialDebtLimit,
  initialOverdueDays,
  initialStoreName,
}: SettingsDialogProps) {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const tPayment = useTranslations("payment");
  const locale = useLocale();
  const router = useRouter();
  const shopLocale = useShopLocale();
  const [currency, setCurrency] = React.useState<string>(shopLocale.currency);
  const [timeZone, setTimeZone] = React.useState<string>(shopLocale.timeZone);
  const [debtLimit, setDebtLimit] = React.useState(initialDebtLimit.toString());
  const [overdueDays, setOverdueDays] = React.useState(initialOverdueDays.toString());
  const [storeName, setStoreName] = React.useState(initialStoreName);
  const [isLoading, setIsLoading] = React.useState(false);
  const [section, setSection] = React.useState<SectionId>("shop");
  // Shop profile: loaded from the settings API when the dialog opens.
  const [profile, setProfile] = React.useState<ShopProfile | null>(null);
  const [draft, setDraft] = React.useState<ShopProfile | null>(null);
  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : []))
      .then((rows: { key: string; value: string }[]) => {
        if (cancelled) return;
        const loaded = shopProfileFromRows(Array.isArray(rows) ? rows : []);
        setProfile(loaded);
        setDraft(loaded);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open]);
  const setField = <K extends keyof ShopProfile>(key: K, value: ShopProfile[K]) =>
    setDraft((current) => (current ? { ...current, [key]: value } : current));

  const pickLogo = (file: File | undefined) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return toast.error(t("logoType"));
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      if (dataUrl.length > RECEIPT_LOGO_MAX_CHARS) return toast.error(t("logoTooBig"));
      setField("receiptLogo", dataUrl);
    };
    reader.readAsDataURL(file);
  };

  React.useEffect(() => {
    setDebtLimit(initialDebtLimit.toString());
    setOverdueDays(initialOverdueDays.toString());
    setStoreName(initialStoreName);
    setCurrency(shopLocale.currency);
    setTimeZone(shopLocale.timeZone);
  }, [initialDebtLimit, initialOverdueDays, initialStoreName, shopLocale.currency, shopLocale.timeZone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!debtLimit || !overdueDays || Number(overdueDays) < 1) {
      setSection("debts");
      toast.error(
        t("invalidField", {
          field: !debtLimit ? t("debtLimit", { currency: CURRENCIES[shopLocale.currency].label }) : t("overdueDays"),
        }),
      );
      return;
    }
    setIsLoading(true);

    try {
      const requests = [];

      if (debtLimit !== initialDebtLimit.toString()) {
        requests.push(
          fetch("/api/settings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              key: "debt_limit",
              value: debtLimit,
            }),
          }),
        );
      }

      if (overdueDays !== initialOverdueDays.toString()) {
        requests.push(
          fetch("/api/settings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              key: "overdue_days",
              value: overdueDays,
            }),
          }),
        );
      }

      if (storeName.trim() !== initialStoreName.trim()) {
        requests.push(
          fetch("/api/settings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              key: STORE_NAME_SETTING_KEY,
              value: storeName.trim(),
            }),
          }),
        );
      }

      for (const [key, value, initial] of [
        [CURRENCY_SETTING_KEY, currency, shopLocale.currency],
        [TIME_ZONE_SETTING_KEY, timeZone, shopLocale.timeZone],
      ] as const) {
        if (value !== initial) {
          requests.push(
            fetch("/api/settings", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ key, value }),
            }),
          );
        }
      }

      if (profile && draft) {
        const changed: [string, string][] = [];
        if (draft.country !== profile.country) changed.push([COUNTRY_SETTING_KEY, draft.country]);
        if (draft.paymentMethods.join(",") !== profile.paymentMethods.join(","))
          changed.push([PAYMENT_METHODS_SETTING_KEY, draft.paymentMethods.join(",")]);
        if (draft.receiptFooter !== profile.receiptFooter)
          changed.push([RECEIPT_FOOTER_SETTING_KEY, draft.receiptFooter]);
        if (draft.receiptLogo !== profile.receiptLogo) changed.push([RECEIPT_LOGO_SETTING_KEY, draft.receiptLogo]);
        if (draft.paymentDetails !== profile.paymentDetails)
          changed.push([PAYMENT_DETAILS_SETTING_KEY, draft.paymentDetails]);
        if (draft.paymentLink !== profile.paymentLink)
          changed.push([PAYMENT_LINK_SETTING_KEY, draft.paymentLink.trim()]);
        if (draft.shopPhone !== profile.shopPhone) changed.push([SHOP_PHONE_SETTING_KEY, draft.shopPhone.trim()]);
        for (const [key, value] of changed) {
          if (!isValidShopProfileValue(key, value)) {
            toast.error(t("invalidField", { field: t(`field.${key}`) }));
            setSection(
              key === PAYMENT_LINK_SETTING_KEY || key === PAYMENT_DETAILS_SETTING_KEY
                ? "payments"
                : key === SHOP_PHONE_SETTING_KEY || key === COUNTRY_SETTING_KEY
                  ? "shop"
                  : "receipt",
            );
            setIsLoading(false);
            return;
          }
          requests.push(
            fetch("/api/settings", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ key, value }),
            }),
          );
        }
      }

      if (requests.length === 0) {
        toast.info(t("noChanges"));
        onOpenChange(false);
        return;
      }

      const responses = await Promise.all(requests);

      if (responses.every((res) => res.ok)) {
        toast.success(t("savedCount", { count: requests.length }));
        router.refresh();
        onOpenChange(false);
      } else {
        toast.error(tCommon("error"));
      }
    } catch (error) {
      console.error("Error saving settings:", error);
      toast.error(tCommon("error"));
    } finally {
      setIsLoading(false);
    }
  };

  const numberLocale = locale === "ru" ? "ru-RU" : "uz-UZ";

  const formatNumber = (value: string) => {
    const number = value.replace(/\D/g, "");
    return new Intl.NumberFormat(numberLocale).format(Number(number));
  };

  const currencyLabel = CURRENCIES[shopLocale.currency].label;
  const lang = locale === "ru" ? "ru" : "uz";
  const activeMeta = SECTIONS.find((item) => item.id === section)!;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(680px,92dvh)] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
        <DialogHeader className="border-b px-6 py-4 text-left">
          <DialogTitle className="text-lg">{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <nav
              aria-label={t("title")}
              className="bg-muted/30 flex shrink-0 gap-1 overflow-x-auto border-b p-2 md:w-60 md:flex-col md:overflow-visible md:border-r md:border-b-0 md:p-3"
            >
              {SECTIONS.map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSection(id)}
                  aria-current={section === id ? "page" : undefined}
                  className={cn(
                    "flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors md:py-2.5",
                    section === id
                      ? "bg-background text-foreground ring-border shadow-sm ring-1"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="font-medium whitespace-nowrap">{t(`section.${id}`)}</span>
                </button>
              ))}
            </nav>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              <div className="mx-auto max-w-xl space-y-6">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-semibold">
                    <activeMeta.icon className="text-muted-foreground size-4" />
                    {t(`section.${section}`)}
                  </h3>
                  <p className="text-muted-foreground mt-1 text-sm">{t(`sectionHint.${section}`)}</p>
                </div>

                <div className={cn("space-y-5", section !== "shop" && "hidden")}>
                  <Field label={t("storeName")} htmlFor="store_name">
                    <Input
                      id="store_name"
                      type="text"
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      maxLength={STORE_NAME_MAX_LENGTH}
                      placeholder={t("storeNamePlaceholder")}
                    />
                  </Field>
                  {draft ? (
                    <>
                      <Field label={t("field.country")} hint={t("countryHint")}>
                        <Select
                          value={draft.country}
                          onValueChange={(value) => setField("country", value as CountryCode)}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {COUNTRY_CODES.map((code) => (
                              <SelectItem key={code} value={code}>
                                {COUNTRIES[code].name[lang]} · +{COUNTRIES[code].code}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                      <Field label={t("field.shop_phone")} htmlFor="shop_phone" hint={t("publicHint")}>
                        <Input
                          id="shop_phone"
                          inputMode="tel"
                          value={draft.shopPhone}
                          placeholder={phonePlaceholder(draft.country)}
                          onChange={(e) => setField("shopPhone", formatPhone(e.target.value, draft.country))}
                        />
                      </Field>
                    </>
                  ) : (
                    <FieldsSkeleton rows={2} />
                  )}
                </div>

                <div className={cn("space-y-5", section !== "debts" && "hidden")}>
                  <Field
                    label={t("debtLimit", { currency: currencyLabel })}
                    htmlFor="debt_limit"
                    hint={t("currentLimit", { amount: formatNumber(debtLimit), currency: currencyLabel })}
                  >
                    <div className="relative">
                      <Input
                        id="debt_limit"
                        type="text"
                        inputMode="numeric"
                        className="pr-16"
                        value={formatNumber(debtLimit)}
                        onChange={(e) => setDebtLimit(e.target.value.replace(/\D/g, ""))}
                        placeholder="2000000"
                      />
                      <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm">
                        {currencyLabel}
                      </span>
                    </div>
                  </Field>
                  <Field
                    label={t("overdueDays")}
                    htmlFor="overdue_days"
                    hint={t("currentOverdue", { days: overdueDays })}
                  >
                    <Input
                      id="overdue_days"
                      type="text"
                      inputMode="numeric"
                      value={overdueDays}
                      onChange={(e) => setOverdueDays(e.target.value.replace(/\D/g, ""))}
                      placeholder="45"
                    />
                  </Field>
                </div>

                <div className={cn("space-y-5", section !== "region" && "hidden")}>
                  <Field label={t("currency")}>
                    <Select value={currency} onValueChange={setCurrency}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCY_CODES.map((code) => (
                          <SelectItem key={code} value={code}>
                            {code} · {CURRENCIES[code].label} · {CURRENCIES[code].name[lang]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label={t("timeZone")}>
                    <Select value={timeZone} onValueChange={setTimeZone}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TIME_ZONES.map((zone) => (
                          <SelectItem key={zone} value={zone}>
                            {zone.replace("_", " ")} (UTC{timeZoneOffsetLabel(zone)})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                <div className={cn("space-y-5", section !== "payments" && "hidden")}>
                  {draft ? (
                    <>
                      <fieldset className="space-y-2">
                        <legend className="mb-2 text-sm font-medium">{t("field.payment_methods")}</legend>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          {PAYMENT_METHODS.map((method) => {
                            const checked = draft.paymentMethods.includes(method);
                            return (
                              <label
                                key={method}
                                className={cn(
                                  "flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm transition-colors",
                                  checked ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                                )}
                              >
                                <Checkbox
                                  checked={checked}
                                  onCheckedChange={(value) =>
                                    setField(
                                      "paymentMethods",
                                      PAYMENT_METHODS.filter((m) =>
                                        m === method ? Boolean(value) : draft.paymentMethods.includes(m),
                                      ),
                                    )
                                  }
                                />
                                <span className="font-medium">
                                  {tPayment(method.toLowerCase() as "cash" | "click" | "card")}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                      <Field label={t("field.payment_link")} htmlFor="payment_link">
                        <Input
                          id="payment_link"
                          type="url"
                          placeholder="https://"
                          value={draft.paymentLink}
                          onChange={(e) => setField("paymentLink", e.target.value)}
                        />
                      </Field>
                      <Field label={t("field.payment_details")} htmlFor="payment_details" hint={t("publicHint")}>
                        <Textarea
                          id="payment_details"
                          rows={3}
                          maxLength={PAYMENT_DETAILS_MAX}
                          placeholder={t("paymentDetailsPlaceholder")}
                          value={draft.paymentDetails}
                          onChange={(e) => setField("paymentDetails", e.target.value)}
                        />
                      </Field>
                    </>
                  ) : (
                    <FieldsSkeleton rows={3} />
                  )}
                </div>

                <div className={cn("space-y-5", section !== "receipt" && "hidden")}>
                  {draft ? (
                    <>
                      <Field label={t("field.receipt_logo")}>
                        <div className="flex items-center gap-3">
                          <label
                            htmlFor="receipt_logo"
                            className="hover:bg-muted/50 flex h-20 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg border border-dashed px-4 transition-colors"
                          >
                            {draft.receiptLogo ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={draft.receiptLogo} alt="" className="h-14 max-w-32 rounded object-contain" />
                            ) : (
                              <ImagePlus className="text-muted-foreground size-6 shrink-0" />
                            )}
                            <span className="text-muted-foreground text-sm">{t("logoUpload")}</span>
                            <input
                              id="receipt_logo"
                              type="file"
                              className="sr-only"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={(e) => {
                                pickLogo(e.target.files?.[0]);
                                e.target.value = "";
                              }}
                            />
                          </label>
                          {draft.receiptLogo && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={t("logoRemove")}
                              title={t("logoRemove")}
                              onClick={() => setField("receiptLogo", "")}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          )}
                        </div>
                      </Field>
                      <Field label={t("field.receipt_footer")} htmlFor="receipt_footer">
                        <Textarea
                          id="receipt_footer"
                          rows={3}
                          maxLength={RECEIPT_FOOTER_MAX}
                          placeholder={t("receiptFooterPlaceholder")}
                          value={draft.receiptFooter}
                          onChange={(e) => setField("receiptFooter", e.target.value)}
                        />
                      </Field>
                      <div className="space-y-2">
                        <p className="text-sm font-medium">{t("preview")}</p>
                        <div className="bg-muted/30 mx-auto w-56 rounded-md border border-dashed p-4 text-center text-xs">
                          {draft.receiptLogo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={draft.receiptLogo} alt="" className="mx-auto mb-2 h-10 max-w-32 object-contain" />
                          ) : null}
                          <p className="text-sm font-semibold">{storeName.trim() || t("storeNamePlaceholder")}</p>
                          <div className="text-muted-foreground my-3 space-y-1.5 border-y border-dashed py-3">
                            <div className="flex justify-between">
                              <span>{tPayment("cash")}</span>
                              <span className="flex items-center gap-1">
                                <Banknote className="size-3" />
                                100 000 {currencyLabel}
                              </span>
                            </div>
                          </div>
                          <p className="text-muted-foreground break-words whitespace-pre-line">
                            {draft.receiptFooter || t("receiptFooterPlaceholder")}
                          </p>
                        </div>
                      </div>
                    </>
                  ) : (
                    <FieldsSkeleton rows={2} />
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-background flex items-center justify-end gap-2 border-t px-6 py-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tCommon("cancel")}
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? tCommon("saving") : tCommon("save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
