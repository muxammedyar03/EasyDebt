import { registerSchema } from "../register";

const valid = {
  shopName: "Baraka",
  firstName: "Ali",
  lastName: "",
  phone: "+998 90 123 45 67",
  username: "ali_shop",
  password: "secret123",
  currency: "UZS",
  website: "",
};

describe("registerSchema", () => {
  it("accepts a normal sign-up", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });
  it("rejects a filled honeypot", () => {
    expect(registerSchema.safeParse({ ...valid, website: "spam.example" }).success).toBe(false);
  });
  it("returns i18n keys as messages", () => {
    const result = registerSchema.safeParse({ ...valid, username: "a b", password: "short" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors.map((e) => e.message).sort()).toEqual(["passwordMin", "usernameInvalid"]);
    }
  });
  it("rejects an unknown currency", () => {
    expect(registerSchema.safeParse({ ...valid, currency: "XXX" }).success).toBe(false);
  });
});
