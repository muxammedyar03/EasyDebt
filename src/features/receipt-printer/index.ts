/**
 * RECEIPT PRINTER — Public API
 *
 * Feature ning tashqi interfeysi.
 */

// Model
export type { SingleReceiptData, TimelineReceiptData, ReceiptBalanceInfo, ReceiptType } from "./model";
export { DEFAULT_RECEIPT_STORE_NAME } from "./model/types";
export { ReceiptSettingsProvider, useReceiptSettings, type ReceiptSettings } from "./model/receipt-settings-context";

// Lib
export { printReceipt, getReceiptContainerId } from "./lib/print-receipt";
export {
  formatReceiptAmount,
  formatReceiptDate,
  formatReceiptTitle,
  formatPaymentType,
  resolveReceiptStoreName,
  escapeReceiptHtml,
  generateSingleReceiptHtml,
  generateTimelineReceiptHtml,
} from "./lib/format-receipt";

// UI
export {
  SingleReceiptTemplate,
  TimelineReceiptTemplate,
  SingleReceiptPreview,
  TimelineReceiptPreview,
} from "./ui/receipt-template";
export { PrintConfirmDialog } from "./ui/print-confirm-dialog";
export { PrintReceiptButton } from "./ui/print-receipt-button";
