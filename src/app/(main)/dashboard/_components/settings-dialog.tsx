"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="store_name">{t("storeName")}</Label>
            <Input
              id="store_name"
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              maxLength={STORE_NAME_MAX_LENGTH}
              placeholder={t("storeNamePlaceholder")}
            />
          </div>
          <div className="grid gap-2">
            <div className="space-y-2">
              <Label>{t("currency")}</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCY_CODES.map((code) => (
                    <SelectItem key={code} value={code}>
                      {code} · {CURRENCIES[code].label} · {CURRENCIES[code].name[locale === "ru" ? "ru" : "uz"]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("timeZone")}</Label>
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
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="debt_limit">{t("debtLimit", { currency: CURRENCIES[shopLocale.currency].label })}</Label>
            <Input
              id="debt_limit"
              type="text"
              value={formatNumber(debtLimit)}
              onChange={(e) => {
                const value = e.target.value.replace(/\D/g, "");
                setDebtLimit(value);
              }}
              placeholder="2000000"
              required
            />
            <p className="text-muted-foreground text-sm">
              {t("currentLimit", { amount: formatNumber(debtLimit), currency: CURRENCIES[shopLocale.currency].label })}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="overdue_days">{t("overdueDays")}</Label>
            <Input
              id="overdue_days"
              type="number"
              min={1}
              value={overdueDays}
              onChange={(e) => setOverdueDays(e.target.value.replace(/\D/g, ""))}
              placeholder="45"
              required
            />
            <p className="text-muted-foreground text-sm">{t("currentOverdue", { days: overdueDays })}</p>
          </div>

          {draft && (
            <div className="space-y-4 border-t pt-4">
              <div className="space-y-2">
                <Label>{t("field.country")}</Label>
                <Select value={draft.country} onValueChange={(value) => setField("country", value as CountryCode)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COUNTRY_CODES.map((code) => (
                      <SelectItem key={code} value={code}>
                        {COUNTRIES[code].name[locale === "ru" ? "ru" : "uz"]} · +{COUNTRIES[code].code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-muted-foreground text-xs">{t("countryHint")}</p>
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">{t("field.payment_methods")}</legend>
                <div className="flex flex-wrap gap-4">
                  {PAYMENT_METHODS.map((method) => (
                    <label key={method} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={draft.paymentMethods.includes(method)}
                        onCheckedChange={(checked) =>
                          setField(
                            "paymentMethods",
                            PAYMENT_METHODS.filter((m) =>
                              m === method ? Boolean(checked) : draft.paymentMethods.includes(m),
                            ),
                          )
                        }
                      />
                      {tPayment(method.toLowerCase() as "cash" | "click" | "card")}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="space-y-2">
                <Label htmlFor="receipt_logo">{t("field.receipt_logo")}</Label>
                <div className="flex items-center gap-3">
                  {draft.receiptLogo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={draft.receiptLogo} alt="" className="h-12 max-w-32 rounded border object-contain" />
                  ) : null}
                  <Input
                    id="receipt_logo"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => pickLogo(e.target.files?.[0])}
                  />
                  {draft.receiptLogo && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setField("receiptLogo", "")}>
                      {t("logoRemove")}
                    </Button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="receipt_footer">{t("field.receipt_footer")}</Label>
                <Textarea
                  id="receipt_footer"
                  rows={2}
                  maxLength={RECEIPT_FOOTER_MAX}
                  placeholder={t("receiptFooterPlaceholder")}
                  value={draft.receiptFooter}
                  onChange={(e) => setField("receiptFooter", e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="shop_phone">{t("field.shop_phone")}</Label>
                <Input
                  id="shop_phone"
                  inputMode="tel"
                  value={draft.shopPhone}
                  placeholder={phonePlaceholder(draft.country)}
                  onChange={(e) => setField("shopPhone", formatPhone(e.target.value, draft.country))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="payment_link">{t("field.payment_link")}</Label>
                <Input
                  id="payment_link"
                  type="url"
                  placeholder="https://"
                  value={draft.paymentLink}
                  onChange={(e) => setField("paymentLink", e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="payment_details">{t("field.payment_details")}</Label>
                <Textarea
                  id="payment_details"
                  rows={2}
                  maxLength={PAYMENT_DETAILS_MAX}
                  placeholder={t("paymentDetailsPlaceholder")}
                  value={draft.paymentDetails}
                  onChange={(e) => setField("paymentDetails", e.target.value)}
                />
                <p className="text-muted-foreground text-xs">{t("publicHint")}</p>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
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
