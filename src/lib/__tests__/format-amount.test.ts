import { balanceToAmountInput, formatAmountInput } from "../format";

describe("formatAmountInput", () => {
  it("groups thousands and keeps whole numbers unchanged", () => {
    expect(formatAmountInput("1234567")).toBe("1 234 567");
    expect(formatAmountInput("")).toBe("");
  });

  it("keeps at most two decimals and accepts a comma", () => {
    expect(formatAmountInput("1234,567")).toBe("1 234.56");
    expect(formatAmountInput("10.5")).toBe("10.5");
    expect(formatAmountInput("10.")).toBe("10.");
    expect(formatAmountInput(".5")).toBe("0.5");
  });

  it("drops letters, extra separators and leading zeros", () => {
    expect(formatAmountInput("a1b2")).toBe("12");
    expect(formatAmountInput("007")).toBe("7");
    expect(formatAmountInput("1.2.3")).toBe("1.23");
  });
});

describe("balanceToAmountInput", () => {
  it("fills the full balance exactly, including kopecks", () => {
    expect(balanceToAmountInput(1234567)).toBe("1 234 567");
    expect(balanceToAmountInput(1234567.5)).toBe("1 234 567.5");
    expect(balanceToAmountInput(99.99)).toBe("99.99");
    expect(balanceToAmountInput(1000)).toBe("1 000");
    expect(balanceToAmountInput(10)).toBe("10");
  });

  it("returns an empty value when nothing is owed", () => {
    expect(balanceToAmountInput(0)).toBe("");
    expect(balanceToAmountInput(-5)).toBe("");
    expect(balanceToAmountInput(Number.NaN)).toBe("");
  });

  it("round-trips through parseFloat", () => {
    for (const n of [0.07, 15.3, 123456.78, 9999999.99]) {
      expect(parseFloat(balanceToAmountInput(n).replace(/\s/g, ""))).toBe(n);
    }
  });
});
