import { activeMobileTab, MOBILE_TABS, visibleMobileTabs } from "@/components/mobile/mobile-tabs";

const keys = (tabs: { key: string }[]) => tabs.map((t) => t.key);

describe("visibleMobileTabs", () => {
  it("shows every tab when the user has the debtor and dashboard permissions", () => {
    const can = new Set(["dashboard.view", "debtors.view"]);
    expect(keys(visibleMobileTabs(MOBILE_TABS, can))).toEqual(["home", "debtors", "quickAdd", "notifications", "more"]);
  });

  it("hides debtor tabs without debtors.view but keeps notifications and more", () => {
    const can = new Set(["dashboard.view"]);
    expect(keys(visibleMobileTabs(MOBILE_TABS, can))).toEqual(["home", "notifications", "more"]);
  });

  it("drops everything permission-gated when the user has no permissions", () => {
    expect(keys(visibleMobileTabs(MOBILE_TABS, new Set()))).toEqual(["notifications", "more"]);
  });
});

describe("activeMobileTab", () => {
  const tabs = visibleMobileTabs(MOBILE_TABS, new Set(["dashboard.view", "debtors.view"]));

  it("matches the dashboard only on its exact path", () => {
    expect(activeMobileTab(tabs, "/dashboard")).toBe("home");
    expect(activeMobileTab(tabs, "/dashboard/reports")).toBeNull();
  });

  it("matches nested debtor routes to the debtors tab", () => {
    expect(activeMobileTab(tabs, "/dashboard/debtors")).toBe("debtors");
    expect(activeMobileTab(tabs, "/dashboard/debtors/abc-123")).toBe("debtors");
  });

  it("never marks the quick-add button active", () => {
    expect(activeMobileTab(tabs, "/dashboard/debtors")).not.toBe("quickAdd");
  });

  it("marks notifications active on its page", () => {
    expect(activeMobileTab(tabs, "/dashboard/notifications")).toBe("notifications");
  });
});
