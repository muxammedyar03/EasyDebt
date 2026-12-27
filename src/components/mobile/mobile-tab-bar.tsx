"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import { useSidebar } from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePermissionSet } from "@/lib/permissions-context";
import { useUnreadNotificationCount } from "@/features/notifications";
import { cn } from "@/lib/utils";
import type { UiVersion } from "@/types/preferences/ui-version";
import { activeMobileTab, MOBILE_TABS, visibleMobileTabs } from "@/components/mobile/mobile-tabs";

const TYPING_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return TYPING_TAGS.has(target.tagName) || target.isContentEditable;
}

/**
 * Bottom tab bar for phones, v2 only. Hidden on classic, on desktop widths, and while a text
 * field has focus so the on-screen keyboard never covers the bar or the field.
 */
export function MobileTabBar({ uiVersion, unreadCount }: { uiVersion: UiVersion; unreadCount: number }) {
  const t = useTranslations("mobileTabs");
  const pathname = usePathname();
  const isMobile = useIsMobile();
  const permissions = usePermissionSet();
  const { setOpenMobile } = useSidebar();
  const [typing, setTyping] = React.useState(false);
  const { data: badge = unreadCount } = useUnreadNotificationCount(unreadCount);

  React.useEffect(() => {
    const onFocusIn = (event: FocusEvent) => setTyping(isTypingTarget(event.target));
    const onFocusOut = () => setTyping(false);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  if (uiVersion !== "v2" || !isMobile || typing) return null;

  const tabs = visibleMobileTabs(MOBILE_TABS, permissions);
  const active = activeMobileTab(tabs, pathname);

  return (
    <nav
      aria-label="Asosiy menyu"
      className="bg-card/95 border-border fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="grid h-16 auto-cols-fr grid-flow-col">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const label = t(tab.key);
          const isActive = active === tab.key;
          const classes = cn(
            "flex h-full w-full flex-col items-center justify-center gap-1 text-xs",
            isActive ? "text-primary" : "text-muted-foreground",
          );
          const body = (
            <>
              <span className="relative">
                <Icon
                  className={cn(
                    "size-5",
                    tab.emphasis && "bg-primary text-primary-foreground size-10 rounded-full p-2.5",
                  )}
                  aria-hidden="true"
                />
                {tab.key === "notifications" && badge > 0 ? (
                  <span className="bg-destructive text-destructive-foreground absolute -top-1 -right-2 min-w-4 rounded-full px-1 text-[10px] leading-4">
                    {Math.min(badge, 99)}
                  </span>
                ) : null}
              </span>
              <span>{label}</span>
            </>
          );
          return (
            <li key={tab.key} className="flex">
              {tab.href ? (
                <Link
                  href={tab.href}
                  className={classes}
                  aria-current={isActive ? "page" : undefined}
                  aria-label={label}
                >
                  {body}
                </Link>
              ) : (
                <button type="button" className={classes} onClick={() => setOpenMobile(true)} aria-label={label}>
                  {body}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
