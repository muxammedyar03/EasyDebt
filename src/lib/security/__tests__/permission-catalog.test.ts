import {
  effectivePermission,
  isPermissionKey,
  permissionParentKey,
  PERMISSION_GROUPS,
  PERMISSION_KEYS,
  roleDefault,
  ROLE_TEMPLATES,
  templateDenials,
} from "../permission-catalog";

describe("permission catalog", () => {
  it("has unique page/action keys and routes", () => {
    expect(new Set(PERMISSION_KEYS).size).toBe(PERMISSION_KEYS.length);
    const routes = PERMISSION_GROUPS.flatMap((group) => group.pages.map((page) => page.route));
    expect(new Set(routes).size).toBe(routes.length);
    expect(isPermissionKey("payments.create")).toBe(true);
    expect(isPermissionKey("not.a.permission")).toBe(false);
    expect(permissionParentKey("payments.create")).toBe("debtors.view");
    expect(permissionParentKey("audit.cancel")).toBe("audit.view");
  });

  it("preserves old role defaults, while allowing grants within role boundaries", () => {
    expect(roleDefault("USER", "debtors.view")).toBe(true);
    expect(roleDefault("USER", "users.view")).toBe(false);
    expect(effectivePermission("USER", "users.view", undefined, undefined, true)).toBe(false);
    expect(effectivePermission("USER", "reports.view", undefined, undefined, true)).toBe(true);
    expect(effectivePermission("ADMIN", "users.view", undefined, undefined, undefined)).toBe(true);
    expect(roleDefault("USER", "audit.undo")).toBe(false);
    expect(roleDefault("USER", "audit.cancel")).toBe(false);
    expect(effectivePermission("ADMIN", "audit.undo", true, false, true)).toBe(false);
  });

  it("never lets a user grant bypass shop or platform denial", () => {
    expect(effectivePermission("USER", "payments.create", true, false, true)).toBe(false);
    expect(effectivePermission("USER", "payments.create", false, true, true)).toBe(false);
    expect(effectivePermission("ADMIN", "payments.create", true, true, false)).toBe(false);
  });

  it("keeps receipt auto-print on by default and lets a shop or user turn it off", () => {
    expect(permissionParentKey("receipts.auto-print")).toBe("debtors.view");
    expect(effectivePermission("USER", "receipts.auto-print", undefined, undefined, undefined)).toBe(true);
    expect(effectivePermission("ADMIN", "receipts.auto-print", undefined, undefined, undefined)).toBe(true);
    expect(effectivePermission("ADMIN", "receipts.auto-print", undefined, false, undefined)).toBe(false);
    expect(effectivePermission("USER", "receipts.auto-print", undefined, undefined, false)).toBe(false);
    expect(effectivePermission("USER", "receipts.auto-print", undefined, false, true)).toBe(false);
  });

  it("reserves platform-only features for a superadmin", () => {
    expect(effectivePermission("USER", "tenant.backup", true, true, true)).toBe(false);
    expect(effectivePermission("ADMIN", "clients.view", true, true, true)).toBe(false);
  });
});

describe("role templates", () => {
  it("a seller can add debts and payments but not see reports", () => {
    const denied = templateDenials("USER", "seller");
    expect(denied).toContain("reports.view");
    expect(denied).toContain("debtors.edit");
    expect(denied).not.toContain("payments.create");
    expect(denied).not.toContain("debts.create");
  });
  it("an accountant sees reports only and never gets a key the role lacks", () => {
    const denied = templateDenials("USER", "accountant");
    expect(denied).toContain("debtors.view");
    expect(denied).not.toContain("reports.view");
    for (const key of ROLE_TEMPLATES.accountant) expect(denied).not.toContain(key);
    expect(denied).not.toContain("users.view"); // already off for USER, nothing to deny
  });
});

describe("company receipts", () => {
  it("stay closed until the shop or the user is given them", () => {
    expect(effectivePermission("ADMIN", "company-receipts.view", undefined, undefined, undefined)).toBe(false);
    expect(effectivePermission("ADMIN", "company-receipts.view", undefined, true, undefined)).toBe(true);
    expect(effectivePermission("USER", "company-receipts.view", undefined, true, undefined)).toBe(false);
    expect(effectivePermission("USER", "company-receipts.view", undefined, true, true)).toBe(true);
    expect(effectivePermission("ADMIN", "company-receipts.view", false, true, true)).toBe(false);
    expect(effectivePermission("SUPER_ADMIN", "company-receipts.view", undefined, undefined, undefined)).toBe(true);
  });
});
