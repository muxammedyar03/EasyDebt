import { z } from "zod";

export type DebtorValidationMessages = {
  firstNameRequired?: string;
  lastNameRequired?: string;
  debtAmountRequired?: string;
};

/**
 * Factory for single debtor form validation schema with optional localized messages.
 */
export function createAddDebtorSchema(messages: DebtorValidationMessages = {}) {
  return z.object({
    first_name: z
      .string()
      .trim()
      .min(1, messages.firstNameRequired ?? "Ism kiritish shart"),
    last_name: z
      .string()
      .trim()
      .min(1, messages.lastNameRequired ?? "Familiya kiritish shart"),
    phone_number: z.string().optional(),
    address: z.string().optional(),
    debt_amount: z.string().optional(),
    debt_description: z.string().optional(),
  });
}

/**
 * Form validation schema for create debtor.
 * Matches API payload: first_name, last_name, phone_number, address, debt_amount, debt_description.
 */
export const addDebtorSchema = createAddDebtorSchema();

export type AddDebtorFormData = z.infer<typeof addDebtorSchema>;

/**
 * Factory for multi-debtor batch creation form schema.
 */
export function createAddDebtorsBatchSchema(messages: DebtorValidationMessages = {}) {
  return z.object({
    debtors: z.array(createAddDebtorSchema(messages)).min(1).max(100),
  });
}

export const addDebtorsBatchSchema = createAddDebtorsBatchSchema();

export type AddDebtorsBatchFormData = z.infer<typeof addDebtorsBatchSchema>;

/**
 * Debt item row validation for itemized debtor creation (Method 2).
 * Allows completely empty rows (ignored on submit), but requires a positive amount if a note is provided.
 */
export function createDebtorDebtItemSchema(messages: DebtorValidationMessages = {}) {
  return z
    .object({
      description: z.string().optional(),
      amount: z.string().optional(),
    })
    .superRefine((item, ctx) => {
      const hasDescription = Boolean(item.description?.trim());
      const cleanAmount = item.amount ? item.amount.replace(/\s/g, "") : "";
      const parsedAmount = cleanAmount ? Number.parseFloat(cleanAmount) : 0;
      if (hasDescription && (!cleanAmount || !Number.isFinite(parsedAmount) || parsedAmount <= 0)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["amount"],
          message: messages.debtAmountRequired ?? "Qarz summasini kiriting",
        });
      }
    });
}

export function createAddItemizedDebtorSchema(messages: DebtorValidationMessages = {}) {
  return z.object({
    first_name: z
      .string()
      .trim()
      .min(1, messages.firstNameRequired ?? "Ism kiritish shart"),
    last_name: z
      .string()
      .trim()
      .min(1, messages.lastNameRequired ?? "Familiya kiritish shart"),
    phone_number: z.string().optional(),
    address: z.string().optional(),
    debts: z.array(createDebtorDebtItemSchema(messages)).min(1).max(100),
  });
}

export const addItemizedDebtorSchema = createAddItemizedDebtorSchema();

export type AddItemizedDebtorFormData = z.infer<typeof addItemizedDebtorSchema>;

export function createAddItemizedDebtorsBatchSchema(messages: DebtorValidationMessages = {}) {
  return z.object({
    debtors: z.array(createAddItemizedDebtorSchema(messages)).min(1).max(100),
  });
}

export const addItemizedDebtorsBatchSchema = createAddItemizedDebtorsBatchSchema();

export type AddItemizedDebtorsBatchFormData = z.infer<typeof addItemizedDebtorsBatchSchema>;
