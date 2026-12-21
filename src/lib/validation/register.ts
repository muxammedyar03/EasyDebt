import { z } from "zod";

import { CURRENCY_CODES, type CurrencyCode } from "@/lib/shop-locale";

export const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]+$/;

/** Sign-up form for a new shop owner. Error messages are i18n keys under "register.errors". */
export const registerSchema = z.object({
  shopName: z.string().trim().min(2, "shopNameMin").max(120),
  firstName: z.string().trim().min(1, "firstNameRequired").max(60),
  lastName: z.string().trim().max(60).optional().default(""),
  phone: z
    .string()
    .trim()
    .max(20)
    .regex(/^\+?[0-9 ()-]{7,20}$/, "phoneInvalid"),
  username: z.string().trim().min(3, "usernameMin").max(32).regex(USERNAME_PATTERN, "usernameInvalid"),
  password: z.string().min(8, "passwordMin").max(128),
  currency: z.enum(CURRENCY_CODES as [CurrencyCode, ...CurrencyCode[]]),
  /** Honeypot: people never see this field, bots fill it in. */
  website: z.string().max(0).optional().default(""),
});

export type RegisterInput = z.infer<typeof registerSchema>;
