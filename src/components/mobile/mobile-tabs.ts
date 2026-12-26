import { Bell, LayoutDashboard, Menu, Plus, UserCog, type LucideIcon } from "lucide-react";

import { sidebarItems } from "@/navigation/sidebar/sidebar-items";

export type MobileTabKey = "home" | "debtors" | "quickAdd" | "notifications" | "more";

export interface MobileTab {
  key: MobileTabKey;
  icon: LucideIcon;
  /** Route the tab opens. Omitted for "more", which opens the sidebar menu. */
  href?: string;
  /** Permission taken from the sidebar item with the same URL; null means every signed-in user. */
  permission: string | null;
  /** Visually raised center button. */
  emphasis?: boolean;
}

function permissionForUrl(url: string): string | null {
  for (const group of sidebarItems) {
    for (const item of group.items) {
      if (item.url === url) return item.permission ?? null;
    }
  }
  return null;
}

/** Tabs in display order, before permission filtering. */
export const MOBILE_TABS: MobileTab[] = [
  { key: "home", icon: LayoutDashboard, href: "/dashboard", permission: permissionForUrl("/dashboard") },
  {
    key: "debtors",
    icon: UserCog,
    href: "/dashboard/debtors",
    permission: permissionForUrl("/dashboard/debtors"),
  },
  // No debt/payment dialog exists without a chosen debtor, so this opens the debtors search.
  {
    key: "quickAdd",
    icon: Plus,
    href: "/dashboard/debtors?focus=search",
    permission: permissionForUrl("/dashboard/debtors"),
    emphasis: true,
  },
  { key: "notifications", icon: Bell, href: "/dashboard/notifications", permission: null },
  { key: "more", icon: Menu, permission: null },
];

/** Keeps the tabs the user may open, in order. Pure so it can be tested without rendering. */
export function visibleMobileTabs(tabs: MobileTab[], can: ReadonlySet<string>): MobileTab[] {
  return tabs.filter((tab) => tab.permission === null || can.has(tab.permission));
}

/** The tab whose route the current path belongs to; "/dashboard" matches only itself. */
export function activeMobileTab(tabs: MobileTab[], pathname: string): MobileTabKey | null {
  let best: MobileTab | null = null;
  for (const tab of tabs) {
    if (!tab.href) continue;
    const path = tab.href.split("?")[0];
    const matches = pathname === path || (path !== "/dashboard" && pathname.startsWith(`${path}/`));
    if (matches && (!best || path.length > best.href!.split("?")[0].length)) best = tab;
  }
  return best?.key ?? null;
}
