"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type LinkStatus = {
  configured: boolean;
  linked: boolean;
  link: { tg_username: string | null; tg_first_name: string | null } | null;
};

const POLL_MS = 3000;
const POLL_FOR_MS = 15 * 60_000;

/**
 * Connects the signed-in user's Telegram: one press opens the bot with a one-time link, the user presses
 * Start, and the app detects the chat by itself (no chat id to type).
 */
export function TelegramConnectCard() {
  const t = useTranslations("telegram");
  const [status, setStatus] = React.useState<LinkStatus | null>(null);
  const [waiting, setWaiting] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  const load = React.useCallback(async () => {
    const response = await fetch("/api/telegram/link", { cache: "no-store" });
    if (!response.ok) return null;
    const data = (await response.json()) as LinkStatus;
    setStatus(data);
    return data;
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    if (!waiting) return;
    const started = Date.now();
    const timer = setInterval(async () => {
      const data = await load();
      if (data?.linked) {
        setWaiting(false);
        toast.success(t("linkedToast"));
      } else if (Date.now() - started > POLL_FOR_MS) {
        setWaiting(false);
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [waiting, load, t]);

  const connect = async () => {
    // Open the tab inside the click so the browser does not block it, then send it to the bot.
    const tab = window.open("", "_blank");
    setPending(true);
    try {
      const response = await fetch("/api/telegram/link", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.url) {
        tab?.close();
        toast.error(t(response.status === 503 ? "notConfigured" : "error"));
        return;
      }
      if (tab) tab.location.href = data.url;
      else window.location.href = data.url;
      setWaiting(true);
    } finally {
      setPending(false);
    }
  };

  const disconnect = async () => {
    setPending(true);
    try {
      await fetch("/api/telegram/link", { method: "DELETE" });
      await load();
      toast.success(t("unlinkedToast"));
    } finally {
      setPending(false);
    }
  };

  if (!status) return null;
  const who = status.link?.tg_username ? `@${status.link.tg_username}` : (status.link?.tg_first_name ?? "");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Send className="size-5" />
          {t("title")}
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {!status.configured ? (
          <p className="text-muted-foreground">{t("notConfigured")}</p>
        ) : status.linked ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>{t("linked", { who })}</p>
            <Button variant="outline" onClick={disconnect} disabled={pending}>
              {t("disconnect")}
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <Button onClick={connect} disabled={pending}>
              <Send className="mr-1 size-4" />
              {t("connect")}
            </Button>
            {waiting ? <p className="text-muted-foreground">{t("waiting")}</p> : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
