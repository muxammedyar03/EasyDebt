import { z } from "zod";

export type DebtorValidationMessages = {
  firstNameRequired?: string;
  lastNameRequired?: string;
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
