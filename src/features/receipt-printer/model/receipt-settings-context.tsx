"use client";

import * as React from "react";

export interface ReceiptSettings {
  /** Chek sarlavhasidagi magazin nomi */
  storeName: string;
  /** To'lovdan keyin chek chiqarish oynasini avtomatik ochish */
  autoPrintAfterPayment: boolean;
  /** Logo printed at the top of the receipt (image data URL); empty for none. */
  logo?: string;
  /** Text printed at the bottom instead of the default thank-you line. */
  footer?: string;
}

const ReceiptSettingsContext = React.createContext<ReceiptSettings>({
  storeName: "",
  autoPrintAfterPayment: true,
});

export function ReceiptSettingsProvider({
  storeName,
  autoPrintAfterPayment,
  logo,
  footer,
  children,
}: ReceiptSettings & { children: React.ReactNode }) {
  const value = React.useMemo(
    () => ({ storeName, autoPrintAfterPayment, logo, footer }),
    [storeName, autoPrintAfterPayment, logo, footer],
  );
  return <ReceiptSettingsContext.Provider value={value}>{children}</ReceiptSettingsContext.Provider>;
}

export function useReceiptSettings(): ReceiptSettings {
  return React.useContext(ReceiptSettingsContext);
}
