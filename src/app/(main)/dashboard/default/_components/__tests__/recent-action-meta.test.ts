import { recentActionIcon, recentActionMoneyKind } from "../recent-action-meta";

describe("recentActionIcon", () => {
  it.each([
    ["CREATE", "COMPANY", "company"],
    ["CREATE", "COMPANY_DEBT", "company"],
    ["CREATE", "DEBTOR", "debtor"],
    ["PAYMENT_ADDED", "PAYMENT", "debtor"],
    ["EXPORT", "DEBTOR", "export"],
    ["IMPORT", "DEBTOR", "import"],
    ["UPDATE", "USER", "user"],
    ["UPDATE", "SETTINGS", "settings"],
    ["CREATE", "PAYMENT_REMINDER", "reminder"],
    ["LOGIN", "SOMETHING_NEW", "system"],
  ])("%s on %s -> %s", (action, entity, icon) => {
    expect(recentActionIcon(action, entity)).toBe(icon);
  });
});

describe("recentActionMoneyKind", () => {
  it("separates debts and payments", () => {
    expect(recentActionMoneyKind("DEBT_ADDED", "DEBT")).toBe("debt");
    expect(recentActionMoneyKind("CREATE", "COMPANY_DEBT")).toBe("debt");
    expect(recentActionMoneyKind("PAYMENT_ADDED", "PAYMENT")).toBe("payment");
    expect(recentActionMoneyKind("CREATE", "COMPANY_PAYMENT")).toBe("payment");
    expect(recentActionMoneyKind("EXPORT", "DEBTOR")).toBeNull();
  });
});
