import { ReactNode } from "react";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AppSidebar } from "@/app/(main)/dashboard/_components/sidebar/app-sidebar";
import { SidebarProviderWithWidth } from "@/app/(main)/dashboard/_components/sidebar/sidebar-provider-with-width";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { getPreference } from "@/server/server-actions";
import {
  SIDEBAR_VARIANT_VALUES,
  SIDEBAR_COLLAPSIBLE_VALUES,
  CONTENT_LAYOUT_VALUES,
  NAVBAR_STYLE_VALUES,
  type SidebarVariant,
  type SidebarCollapsible,
  type ContentLayout,
  type NavbarStyle,
} from "@/types/preferences/layout";
import { getDashboardLayoutData } from "@/lib/dashboard-layout";
import { getEffectivePermissionKeys } from "@/lib/security/permission-access";
import { PermissionsProvider } from "@/lib/permissions-context";
import { ReceiptSettingsProvider } from "@/features/receipt-printer/model/receipt-settings-context";
import { ShopLocaleProvider } from "@/lib/shop-locale-context";

import { AccountSwitcher } from "./_components/sidebar/account-switcher";
import { ClientSwitcher } from "./_components/client-switcher";
import { NotificationsDropdown } from "./_components/notifications-dropdown";
import { DesktopSyncBar } from "./_components/desktop-sync-bar";
import HeaderLockButton from "../_components/HeaderLockButton.client";
import PinGate from "../_components/PinGate.client";
import { ThemeSwitcher } from "./_components/sidebar/theme-switcher";
import { UiVersionSwitcher } from "@/components/ui-version-switcher";
import { MobileTabBar } from "@/components/mobile/mobile-tab-bar";
import { RecentActionsDrawer } from "./_components/recent-actions-drawer";
import {
  UI_VERSION_COOKIE,
  UI_VERSION_VALUES,
  DEFAULT_UI_VERSION,
  type UiVersion,
} from "@/types/preferences/ui-version";

export default async function Layout({ children }: Readonly<{ children: ReactNode }>) {
  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar_state")?.value === "true";

  const [layoutData, sidebarVariant, sidebarCollapsible, contentLayout, navbarStyle, uiVersion] = await Promise.all([
    getDashboardLayoutData(),
    getPreference<SidebarVariant>("sidebar_variant", SIDEBAR_VARIANT_VALUES, "inset"),
    getPreference<SidebarCollapsible>("sidebar_collapsible", SIDEBAR_COLLAPSIBLE_VALUES, "icon"),
    getPreference<ContentLayout>("content_layout", CONTENT_LAYOUT_VALUES, "centered"),
    getPreference<NavbarStyle>("navbar_style", NAVBAR_STYLE_VALUES, "scroll"),
    getPreference<UiVersion>(UI_VERSION_COOKIE, UI_VERSION_VALUES, DEFAULT_UI_VERSION),
  ]);

  const {
    session,
    debtLimit,
    overdueDays,
    storeName,
    currency,
    timeZone,
    activeUser: formattedActiveUser,
    notifications,
    unreadCount,
    currentClient,
    clients,
    shopProfile,
  } = layoutData;
  if (!session) {
    redirect("/auth/login?reason=session_expired");
  }
  const allowedPermissions = await getEffectivePermissionKeys(session);
  const receiptStoreName = storeName || currentClient?.name || "";
  const autoPrintAfterPayment = allowedPermissions.includes("receipts.auto-print");

  return (
    <PermissionsProvider permissions={allowedPermissions}>
      <ShopLocaleProvider
        currency={currency}
        timeZone={timeZone}
        country={shopProfile.country}
        paymentMethods={shopProfile.paymentMethods}
      >
        <ReceiptSettingsProvider
          storeName={receiptStoreName}
          autoPrintAfterPayment={autoPrintAfterPayment}
          logo={shopProfile.receiptLogo}
          footer={shopProfile.receiptFooter}
        >
          <SidebarProviderWithWidth defaultOpenFromCookie={defaultOpen}>
            <AppSidebar
              variant={sidebarVariant}
              collapsible={sidebarCollapsible}
              allowedPermissions={allowedPermissions}
            />
            <SidebarInset
              data-content-layout={contentLayout}
              className={cn(
                "data-[content-layout=centered]:!mx-auto data-[content-layout=centered]:max-w-screen-2xl",
                "max-[113rem]:peer-data-[variant=inset]:!mr-2 min-[101rem]:peer-data-[variant=inset]:peer-data-[state=collapsed]:!mr-auto",
              )}
            >
              <header
                data-navbar-style={navbarStyle}
                className={cn(
                  "flex h-12 shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12",
                  "data-[navbar-style=sticky]:bg-background/50 data-[navbar-style=sticky]:sticky data-[navbar-style=sticky]:top-0 data-[navbar-style=sticky]:z-50 data-[navbar-style=sticky]:overflow-hidden data-[navbar-style=sticky]:rounded-t-[inherit] data-[navbar-style=sticky]:backdrop-blur-md",
                )}
              >
                <div className="flex w-full items-center justify-between gap-2 px-3 sm:px-4 lg:px-6">
                  <div className="flex shrink-0 items-center gap-1 lg:gap-2">
                    <SidebarTrigger className="md:-ml-4" />
                    <Separator orientation="vertical" className="mx-2 data-[orientation=vertical]:h-6" />
                    <DesktopSyncBar />
                  </div>
                  <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                    {uiVersion === "v2" && allowedPermissions.includes("audit.view") ? <RecentActionsDrawer /> : null}
                    {/* Going back to classic must work on every width; opting in stays on desktop. */}
                    <UiVersionSwitcher
                      current={uiVersion}
                      className={uiVersion === "v2" ? "" : "hidden lg:inline-flex"}
                    />
                    <ClientSwitcher role={session.role} currentClient={currentClient} clients={clients} />
                    <NotificationsDropdown notifications={notifications} unreadCount={unreadCount} />
                    <div className="shrink-0">{session?.userId && <HeaderLockButton />}</div>
                    <LanguageSwitcher className="hidden h-10 lg:inline-flex" />
                    <ThemeSwitcher />
                    <AccountSwitcher
                      activeUser={formattedActiveUser}
                      debtLimit={debtLimit}
                      overdueDays={overdueDays}
                      storeName={storeName}
                    />
                  </div>
                </div>
              </header>
              <div className="h-full p-4 xl:p-6">{children}</div>
              {/* Keeps the last content above the phone tab bar (v2 only, hidden from md up). */}
              {uiVersion === "v2" ? <div className="h-16 md:hidden" /> : null}
              <MobileTabBar uiVersion={uiVersion} unreadCount={unreadCount} />
              {session?.userId ? <PinGate userId={session.userId} pinLength={4} /> : null}
            </SidebarInset>
          </SidebarProviderWithWidth>
        </ReceiptSettingsProvider>
      </ShopLocaleProvider>
    </PermissionsProvider>
  );
}
