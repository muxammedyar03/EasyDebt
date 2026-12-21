"use client";

import * as React from "react";

import { CURRENCIES, DEFAULT_CURRENCY, DEFAULT_TIME_ZONE, formatMoney, type CurrencyCode } from "@/lib/shop-locale";
import {
  DEFAULT_COUNTRY,
  formatPhone,
  PAYMENT_METHODS,
  phonePlaceholder,
  type CountryCode,
  type PaymentMethod,
} from "@/lib/shop-profile";

export type ShopLocale = {
  currency: CurrencyCode;
  timeZone: string;
  /** Drives phone formatting; defaults to Uzbekistan. */
  country?: CountryCode;
  /** Payment methods the shop accepts; defaults to all. */
  paymentMethods?: PaymentMethod[];
};

const ShopLocaleContext = React.createContext<ShopLocale>({ currency: DEFAULT_CURRENCY, timeZone: DEFAULT_TIME_ZONE });

export function ShopLocaleProvider({
  currency,
  timeZone,
  country,
  paymentMethods,
  children,
}: ShopLocale & { children: React.ReactNode }) {
  const methodsKey = paymentMethods?.join(",");
  const value = React.useMemo(
    () => ({
      currency,
      timeZone,
      country,
      paymentMethods: methodsKey ? (methodsKey.split(",") as PaymentMethod[]) : undefined,
    }),
    [currency, timeZone, country, methodsKey],
  );
  return <ShopLocaleContext.Provider value={value}>{children}</ShopLocaleContext.Provider>;
}

export const useShopLocale = (): ShopLocale => React.useContext(ShopLocaleContext);

/** `money(1500)` in the shop's currency, e.g. "1,500 so'm" or "1,500 ₸". */
export function useMoney() {
  const { currency } = useShopLocale();
  return React.useCallback((amount: number) => formatMoney(amount, currency), [currency]);
}

/** Currency label alone ("so'm", "₸"), for field captions. */
export function useCurrencyLabel(): string {
  return CURRENCIES[useShopLocale().currency].label;
}

/** Phone formatting in the shop's country: `{ format, placeholder }`. */
export function usePhoneFormat() {
  const country = useShopLocale().country ?? DEFAULT_COUNTRY;
  return React.useMemo(
    () => ({ format: (value: string) => formatPhone(value, country), placeholder: phonePlaceholder(country), country }),
    [country],
  );
}

/** Payment methods to offer in payment forms. */
export function usePaymentMethods(): PaymentMethod[] {
  return useShopLocale().paymentMethods ?? [...PAYMENT_METHODS];
}
