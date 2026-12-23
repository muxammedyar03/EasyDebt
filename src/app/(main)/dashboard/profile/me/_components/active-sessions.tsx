"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Laptop, Loader2, LogOut, Smartphone } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type DeviceSession = {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastSeenAt: string;
  current: boolean;
};

/** "Chrome · Windows" from a user agent; good enough to recognise one's own devices. */
export function describeDevice(userAgent: string | null): { label: string; mobile: boolean } {
  const ua = userAgent ?? "";
  const mobile = /Mobile|Android|iPhone|iPad/i.test(ua);
  const os = /Windows/i.test(ua)
    ? "Windows"
    : /iPhone|iPad|iOS/i.test(ua)
      ? "iOS"
      : /Mac OS X|Macintosh/i.test(ua)
        ? "macOS"
        : /Android/i.test(ua)
          ? "Android"
          : /Linux/i.test(ua)
            ? "Linux"
            : null;
  const browser = /Tauri/i.test(ua)
    ? "EasyDebt Desktop"
    : /Edg\//i.test(ua)
      ? "Edge"
      : /YaBrowser/i.test(ua)
        ? "Yandex"
        : /OPR\//i.test(ua)
          ? "Opera"
          : /Chrome\//i.test(ua)
            ? "Chrome"
            : /Firefox\//i.test(ua)
              ? "Firefox"
              : /Safari\//i.test(ua)
                ? "Safari"
                : null;
  return { label: [browser, os].filter(Boolean).join(" · ") || "?", mobile };
}

export function ActiveSessions() {
  const t = useTranslations("profile");
  const locale = useLocale();
  const dateLocale = locale === "ru" ? "ru-RU" : "uz-UZ";
  const [pending, setPending] = React.useState<string | null>(null);
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["auth-sessions"],
    queryFn: async () => {
      const res = await fetch("/api/auth/sessions");
      if (!res.ok) throw new Error("load");
      return (await res.json()) as { sessions: DeviceSession[]; currentSessionId: string | null };
    },
  });

  const signOut = async (id: string | "others") => {
    if (id === "others" && !confirm(t("sessionsSignOutOthersConfirm"))) return;
    setPending(id);
    try {
      const res = await fetch(id === "others" ? "/api/auth/sessions" : `/api/auth/sessions/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      toast.success(id === "others" ? t("sessionsSignedOutOthers") : t("sessionsSignedOut"));
      await refetch();
    } catch {
      toast.error(t("sessionsError"));
    } finally {
      setPending(null);
    }
  };

  const sessions = data?.sessions ?? [];
  const others = sessions.filter((s) => !s.current);
  const when = (value: string) =>
    new Date(value).toLocaleString(dateLocale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1.5">
          <CardTitle>{t("sessionsTitle")}</CardTitle>
          <CardDescription>{t("sessionsDesc")}</CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void signOut("others")}
          disabled={pending !== null || isLoading}
        >
          {pending === "others" ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />}
          {t("sessionsSignOutOthers")}
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <Loader2 className="text-muted-foreground size-5 animate-spin" />
        ) : (
          <>
            {sessions.map((session) => {
              const device = describeDevice(session.userAgent);
              const Icon = device.mobile ? Smartphone : Laptop;
              return (
                <div key={session.id} className="flex items-center gap-3 rounded-lg border p-3">
                  <Icon className="text-muted-foreground size-5 shrink-0" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      {device.label}
                      {session.current && <Badge variant="secondary">{t("sessionsThisDevice")}</Badge>}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {t("sessionsLastSeen", { when: when(session.lastSeenAt) })}
                      {session.ipAddress ? ` · ${session.ipAddress}` : ""}
                    </p>
                  </div>
                  {!session.current && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void signOut(session.id)}
                      disabled={pending !== null}
                    >
                      {pending === session.id ? <Loader2 className="size-4 animate-spin" /> : t("sessionsSignOut")}
                    </Button>
                  )}
                </div>
              );
            })}
            {!data?.currentSessionId && <p className="text-muted-foreground text-xs">{t("sessionsLegacyHint")}</p>}
            {sessions.length > 0 && others.length === 0 && (
              <p className="text-muted-foreground text-xs">{t("sessionsOnlyThis")}</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
