/**
 * RECEIPT PRINTER — Type Definitions
 *
 * Termal chek printer uchun ma'lumot tuzilmalari.
 * Yakka tranzaksiya cheklari va butun timeline cheklari uchun.
 */

export type ReceiptType = "DEBT" | "PAYMENT";

/** Chek sarlavhasi uchun standart nom (magazin nomi kiritilmagan bo'lsa). */
export const DEFAULT_RECEIPT_STORE_NAME = "EasyDebt";

/**
 * Yakka tranzaksiya chek ma'lumotlari
 * (Qarz qo'shilganda yoki to'lov qabul qilinganda)
 */
export interface SingleReceiptData {
  /** Chek sarlavhasidagi magazin nomi */
  storeName?: string;
  type: ReceiptType;
  docNumber: string | number;
  date: Date;
  debtorName: string;
  debtorPhone: string | null;
  employeeName: string | null;
  amount: number;
  paymentType?: "CASH" | "CLICK" | "CARD";
  description?: string | null;
  previousBalance: number;
  newBalance: number;
}

/**
 * Timeline chek ma'lumotlari
 * (Butun tarix — debtor detail page dan)
 */
export interface TimelineReceiptData {
  /** Chek sarlavhasidagi magazin nomi */
  storeName?: string;
  debtorName: string;
  debtorPhone: string | null;
  debtorAddress: string | null;
  employeeName: string | null;
  timeline: Array<{
    type: "DEBT" | "PAYMENT";
    amount: number;
    date: Date;
    description?: string | null;
    paymentType?: "CASH" | "CLICK" | "CARD";
  }>;
  totalDebt: number;
  totalPaid: number;
  remaining: number;
  generatedAt: Date;
}

/**
 * API response dan keladigan balance ma'lumotlari
 */
export interface ReceiptBalanceInfo {
  previousBalance: number;
  newBalance: number;
  debtorName: string;
  debtorPhone: string | null;
  employeeName: string | null;
}
