/**
 * Validation tests for addDebtorSchema (centralized in lib/validation).
 */
import {
  addDebtorSchema,
  addDebtorsBatchSchema,
  addItemizedDebtorSchema,
  addItemizedDebtorsBatchSchema,
  createAddDebtorsBatchSchema,
  createAddItemizedDebtorsBatchSchema,
} from "../debtor";

describe("addDebtorSchema", () => {
  describe("valid", () => {
    it("accepts minimal required fields", () => {
      const result = addDebtorSchema.safeParse({
        first_name: "John",
        last_name: "Doe",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.first_name).toBe("John");
        expect(result.data.last_name).toBe("Doe");
      }
    });

    it("accepts all optional fields", () => {
      const result = addDebtorSchema.safeParse({
        first_name: "Jane",
        last_name: "Smith",
        phone_number: "+998901234567",
        address: "Toshkent",
        debt_amount: "1000000",
        debt_description: "Initial",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.phone_number).toBe("+998901234567");
        expect(result.data.debt_amount).toBe("1000000");
      }
    });

    it("accepts empty string for optional fields", () => {
      const result = addDebtorSchema.safeParse({
        first_name: "A",
        last_name: "B",
        phone_number: "",
        address: "",
      });
      expect(result.success).toBe(true);
    });
  });

  describe("invalid", () => {
    it("rejects missing first_name", () => {
      const result = addDebtorSchema.safeParse({
        last_name: "Doe",
      });
      expect(result.success).toBe(false);
    });

    it("rejects empty first_name", () => {
      const result = addDebtorSchema.safeParse({
        first_name: "",
        last_name: "Doe",
      });
      expect(result.success).toBe(false);
    });

    it("rejects missing last_name", () => {
      const result = addDebtorSchema.safeParse({
        first_name: "John",
      });
      expect(result.success).toBe(false);
    });

    it("rejects empty last_name", () => {
      const result = addDebtorSchema.safeParse({
        first_name: "John",
        last_name: "",
      });
      expect(result.success).toBe(false);
    });

    it("rejects when first_name is not a string", () => {
      const result = addDebtorSchema.safeParse({
        first_name: 123,
        last_name: "Doe",
      });
      expect(result.success).toBe(false);
    });

    it("rejects whitespace-only first_name", () => {
      const result = addDebtorSchema.safeParse({
        first_name: "   ",
        last_name: "Doe",
      });
      expect(result.success).toBe(false);
    });
  });
});

describe("addDebtorsBatchSchema", () => {
  it("accepts multiple valid debtors", () => {
    const result = addDebtorsBatchSchema.safeParse({
      debtors: [
        { first_name: "Ali", last_name: "Valiyev", debt_amount: "500 000" },
        { first_name: "Bek", last_name: "Karimov", phone_number: "+998 90 123 45 67" },
      ],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.debtors).toHaveLength(2);
    }
  });

  it("rejects empty debtors array", () => {
    const result = addDebtorsBatchSchema.safeParse({ debtors: [] });
    expect(result.success).toBe(false);
  });

  it("rejects when any debtor in batch is missing last_name", () => {
    const schema = createAddDebtorsBatchSchema({
      firstNameRequired: "Введите имя",
      lastNameRequired: "Введите фамилию",
    });
    const result = schema.safeParse({
      debtors: [
        { first_name: "Ali", last_name: "Valiyev" },
        { first_name: "Bek", last_name: "" },
      ],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Введите фамилию");
    }
  });
});

describe("addItemizedDebtorSchema & addItemizedDebtorsBatchSchema", () => {
  it("accepts multiple itemized debt entries", () => {
    const result = addItemizedDebtorSchema.safeParse({
      first_name: "Ali",
      last_name: "Valiyev",
      debts: [
        { description: "armatura", amount: "100 000" },
        { description: "kraska temir uchun", amount: "50 000" },
        { description: "balgarka uchun keramik tosh 2-ta", amount: "80 000" },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("allows leaving a debt row completely empty", () => {
    const result = addItemizedDebtorsBatchSchema.safeParse({
      debtors: [
        {
          first_name: "Ali",
          last_name: "Valiyev",
          debts: [{ description: "", amount: "" }],
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects a debt row that has a description without a positive amount", () => {
    const schema = createAddItemizedDebtorsBatchSchema({
      debtAmountRequired: "Qarz summasini kiriting",
    });
    const result = schema.safeParse({
      debtors: [
        {
          first_name: "Ali",
          last_name: "Valiyev",
          debts: [{ description: "armatura", amount: "" }],
        },
      ],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Qarz summasini kiriting");
    }
  });
});
