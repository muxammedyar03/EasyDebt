import { paymentReminderText } from "../reminder-text";

const at = new Date(2026, 11, 21, 15, 30);

it("speaks to the shop user in their language, not to the debtor", () => {
  const uz = paymentReminderText("uz", { debtorName: "Ali Valiyev", note: null, localTime: at });
  expect(uz.title).toBe("To'lov eslatmasi");
  expect(uz.message).toContain("Ali Valiyev bilan to'lov haqida gaplashish vaqti keldi");
  const ru = paymentReminderText("ru", { debtorName: "Ali Valiyev", note: null, localTime: at });
  expect(ru.title).toBe("Напоминание об оплате");
  expect(ru.message).toContain("Пора напомнить Ali Valiyev");
});

it("falls back to Uzbek and keeps the note", () => {
  const text = paymentReminderText(null, { debtorName: "Ali", note: "kechqurun", localTime: at });
  expect(text.message.startsWith("Ali: kechqurun (")).toBe(true);
});
