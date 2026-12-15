import { z } from "zod";

export const TELEGRAM_EVENT_TYPES = [
  "PAYMENT",
  "DEBT",
  "DEBTOR",
  "PERMISSION",
  "LOGIN",
  "ADD",
  "EDIT",
  "DELETE",
  "CANCEL",
  "OVERDUE",
  "DEBT_LIMIT",
  "PAYMENT_REMINDER",
] as const;
export type TelegramEventType = (typeof TELEGRAM_EVENT_TYPES)[number];

export const TELEGRAM_EVENT_LABELS: Record<TelegramEventType, string> = {
  PAYMENT: "To‘lovlar",
  DEBT: "Qarzlar",
  DEBTOR: "Qarzdorlar",
  PERMISSION: "Ruxsatlar",
  LOGIN: "Tizimga kirish",
  ADD: "Qo‘shish amallari",
  EDIT: "Tahrirlash amallari",
  DELETE: "O‘chirish amallari",
  CANCEL: "Bekor qilish amallari",
  OVERDUE: "Muddati o‘tgan qarzlar",
  DEBT_LIMIT: "Qarz limiti",
  PAYMENT_REMINDER: "To‘lov eslatmalari",
};

export const TELEGRAM_BACKUP_MODES = ["OFF", "SHOP", "SUPERADMIN", "BOTH"] as const;
export type TelegramBackupMode = (typeof TELEGRAM_BACKUP_MODES)[number];

export const TELEGRAM_BACKUP_MODE_LABELS: Record<TelegramBackupMode, string> = {
  OFF: "O‘chiq",
  SHOP: "Faqat do‘kon chatiga",
  SUPERADMIN: "Faqat superadmin chatiga",
  BOTH: "Do‘kon va superadmin chatlariga",
};

export function normalizeTelegramChatId(value: string | null | undefined): string | null {
  const normalized = value?.trim() ?? "";
  return normalized || null;
}

export function isValidTelegramChatId(value: string): boolean {
  if (!/^-?\d{1,20}$/.test(value)) return false;
  return !/^0+$/.test(value.replace(/^-/, ""));
}

const chatIdSchema = z.preprocess(
  (value) => (typeof value === "string" ? normalizeTelegramChatId(value) : value),
  z
    .union([z.string().regex(/^-?\d{1,20}$/), z.null()])
    .refine((value) => value === null || isValidTelegramChatId(value), {
      message: "Chat ID raqamli bo‘lishi kerak",
    }),
);

export const telegramBotConfigSchema = z
  .object({
    token: z.string().max(512).optional(),
    deleteToken: z.boolean().optional(),
    enabled: z.boolean().optional(),
    superadminChatId: chatIdSchema.optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.deleteToken && value.token?.trim()) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Tokenni o‘chirish va yangilashni bir vaqtda bajarmang",
      });
    }
  });

export const telegramClientSettingsSchema = z
  .object({
    chatId: chatIdSchema,
    eventTypes: z.array(z.enum(TELEGRAM_EVENT_TYPES)).max(TELEGRAM_EVENT_TYPES.length),
    backupMode: z.enum(TELEGRAM_BACKUP_MODES),
    backupTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, "Vaqt HH:mm formatida bo‘lishi kerak"),
  })
  .strict()
  .superRefine((value, context) => {
    if (new Set(value.eventTypes).size !== value.eventTypes.length) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["eventTypes"], message: "Takrorlangan hodisa turi" });
    }
    if (value.eventTypes.length > 0 && !value.chatId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["chatId"],
        message: "Hodisalar uchun do‘kon chat ID sini kiriting",
      });
    }
    if ((value.backupMode === "SHOP" || value.backupMode === "BOTH") && !value.chatId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["chatId"],
        message: "Do‘kon zaxirasi uchun chat ID sini kiriting",
      });
    }
  });

export function parseTelegramClientId(value: string): number | null {
  if (!/^\d{1,10}$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
