"use client";

import * as React from "react";

export interface ReceiptSettings {
  /** Chek sarlavhasidagi magazin nomi */
  storeName: string;
  /** To'lovdan keyin chek chiqarish oynasini avtomatik ochish */
  autoPrintAfterPayment: boolean;
}

const ReceiptSettingsContext = React.createContext<ReceiptSettings>({
  storeName: "",
  autoPrintAfterPayment: true,
});

export function ReceiptSettingsProvider({
  storeName,
  autoPrintAfterPayment,
  children,
}: ReceiptSettings & { children: React.ReactNode }) {
  const value = React.useMemo(() => ({ storeName, autoPrintAfterPayment }), [storeName, autoPrintAfterPayment]);
  return <ReceiptSettingsContext.Provider value={value}>{children}</ReceiptSettingsContext.Provider>;
}

export function useReceiptSettings(): ReceiptSettings {
  return React.useContext(ReceiptSettingsContext);
}
