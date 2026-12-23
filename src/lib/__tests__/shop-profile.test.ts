import {
  formatPhone,
  isValidPaymentLink,
  isValidReceiptLogo,
  isValidShopProfileValue,
  parsePaymentMethods,
  shopProfileFromRows,
} from "../shop-profile";

it("formats phone numbers per country", () => {
  expect(formatPhone("901234567", "UZ")).toBe("+998 90 123 45 67");
  expect(formatPhone("+998901234567", "UZ")).toBe("+998 90 123 45 67");
  expect(formatPhone("77011234567", "KZ")).toBe("+7 701 123 45 67");
  expect(formatPhone("555123456", "KG")).toBe("+996 555 123 456");
  expect(formatPhone("", "UZ")).toBe("");
});

it("keeps payment methods to the known three, defaulting to all", () => {
  expect(parsePaymentMethods("CASH,CARD")).toEqual(["CASH", "CARD"]);
  expect(parsePaymentMethods("")).toEqual(["CASH", "CLICK", "CARD"]);
  expect(isValidShopProfileValue("payment_methods", "CASH,BITCOIN")).toBe(false);
  expect(isValidShopProfileValue("payment_methods", "CASH,CASH")).toBe(false);
});

it("accepts only https payment links and image data URLs for the logo", () => {
  expect(isValidPaymentLink("https://my.click.uz/pay?id=1")).toBe(true);
  expect(isValidPaymentLink("http://example.com")).toBe(false);
  expect(isValidPaymentLink("javascript:alert(1)")).toBe(false);
  expect(isValidPaymentLink("https://user:pw@evil.example")).toBe(false);
  expect(isValidReceiptLogo("data:image/png;base64,iVBORw0KGgo=")).toBe(true);
  expect(isValidReceiptLogo("data:image/svg+xml;base64,PHN2Zz4=")).toBe(false);
  expect(isValidReceiptLogo("https://example.com/logo.png")).toBe(false);
});

it("drops stored values that no longer pass validation", () => {
  const profile = shopProfileFromRows([
    { key: "country", value: "ZZ" },
    { key: "payment_link", value: "javascript:alert(1)" },
  ]);
  expect(profile.country).toBe("UZ");
  expect(profile.paymentLink).toBe("");
});
