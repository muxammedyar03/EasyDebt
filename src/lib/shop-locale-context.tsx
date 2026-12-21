"use client";

import * as React from "react";

import { CURRENCIES, DEFAULT_CURRENCY, DEFAULT_TIME_ZONE, formatMoney, type CurrencyCode } from "@/lib/shop-locale";

export type ShopLocale = { currency: CurrencyCode; timeZone: string };

const ShopLocaleContext = React.createContext<ShopLocale>({ currency: DEFAULT_CURRENCY, timeZone: DEFAULT_TIME_ZONE });

export function ShopLocaleProvider({ currency, timeZone, children }: ShopLocale & { children: React.ReactNode }) {
  const value = React.useMemo(() => ({ currency, timeZone }), [currency, timeZone]);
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
