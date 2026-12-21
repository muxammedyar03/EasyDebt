import { format } from "date-fns";
import { ru, uz } from "date-fns/locale";

import { isAppLocale, type AppLocale } from "@/i18n/config";

/**
 * Text of the notification a shop user gets when a payment reminder is due.
 * The reminder goes to the user who set it (no SMS to the debtor yet), so it speaks to that user.
 */
export function paymentReminderText(
  locale: string | null | undefined,
  input: { debtorName: string; note: string | null; localTime: Date },
): { title: string; message: string } {
  const lang: AppLocale = isAppLocale(locale) ? locale : "uz";
  const when = format(input.localTime, "d-MMMM yyyy, HH:mm", { locale: lang === "ru" ? ru : uz });
  if (lang === "ru") {
    return {
      title: "Напоминание об оплате",
      message: input.note
        ? `${input.debtorName}: ${input.note} (${when})`
        : `Пора напомнить ${input.debtorName} об оплате (${when})`,
    };
  }
  return {
    title: "To'lov eslatmasi",
    message: input.note
      ? `${input.debtorName}: ${input.note} (${when})`
      : `${input.debtorName} bilan to'lov haqida gaplashish vaqti keldi (${when})`,
  };
}
