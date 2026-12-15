"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  TELEGRAM_BACKUP_MODE_LABELS,
  TELEGRAM_BACKUP_MODES,
  TELEGRAM_EVENT_LABELS,
  TELEGRAM_EVENT_TYPES,
  type TelegramBackupMode,
  type TelegramEventType,
} from "@/lib/telegram/admin-config";

type BotStatus = {
  configured: boolean;
  botUsername: string | null;
  superadminChatId: string;
  enabled: boolean;
  updatedAt: string | null;
};

type ShopSetting = {
  clientId: number;
  name: string;
  active: boolean;
  chatId: string;
  eventTypes: TelegramEventType[];
  backupMode: TelegramBackupMode;
  backupTime: string;
};

const inputClass = "mt-1.5";

async function responseError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { error?: string };
    return body.error || fallback;
  } catch {
    return fallback;
  }
}

export function TelegramSettings() {
  const [bot, setBot] = useState<BotStatus | null>(null);
  const [shops, setShops] = useState<ShopSetting[]>([]);
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingBot, setSavingBot] = useState(false);
  const [savingShop, setSavingShop] = useState<number | null>(null);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const loadSettings = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/telegram", { cache: "no-store", signal });
      if (!response.ok) throw new Error(await responseError(response, "Telegram sozlamalarini yuklab bo‘lmadi"));
      const data = (await response.json()) as { bot: BotStatus; clients: ShopSetting[] };
      setBot(data.bot);
      setShops(data.clients);
    } catch (loadError) {
      if (loadError instanceof DOMException && loadError.name === "AbortError") return;
      setError(loadError instanceof Error ? loadError.message : "Telegram sozlamalarini yuklab bo‘lmadi");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadSettings(controller.signal);
    return () => controller.abort();
  }, [loadSettings]);

  function updateShop(clientId: number, patch: Partial<ShopSetting>) {
    setShops((current) => current.map((shop) => (shop.clientId === clientId ? { ...shop, ...patch } : shop)));
  }

  async function saveBot(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!bot) return;
    setSavingBot(true);
    setStatus("");
    setError("");
    try {
      const response = await fetch("/api/admin/telegram", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          token: token.trim() || undefined,
          superadminChatId: bot.superadminChatId,
          enabled: bot.enabled,
        }),
      });
      if (!response.ok) throw new Error(await responseError(response, "Bot sozlamalari saqlanmadi"));
      const result = (await response.json()) as { bot: BotStatus };
      setBot(result.bot);
      setToken("");
      setStatus("Bot sozlamalari saqlandi. Token hech qachon sahifada qayta ko‘rsatilmaydi.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Bot sozlamalari saqlanmadi");
    } finally {
      setSavingBot(false);
    }
  }

  async function deleteBotToken() {
    if (!bot || !window.confirm("Saqlangan bot tokenini o‘chirib tashlaysizmi?")) return;
    setSavingBot(true);
    setStatus("");
    setError("");
    try {
      const response = await fetch("/api/admin/telegram", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ deleteToken: true, superadminChatId: bot.superadminChatId, enabled: false }),
      });
      if (!response.ok) throw new Error(await responseError(response, "Bot tokeni o‘chirilmadi"));
      const result = (await response.json()) as { bot: BotStatus };
      setBot(result.bot);
      setToken("");
      setStatus("Saqlangan bot tokeni o‘chirildi.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Bot tokeni o‘chirilmadi");
    } finally {
      setSavingBot(false);
    }
  }

  async function testBot() {
    setTesting(true);
    setStatus("");
    setError("");
    try {
      const response = await fetch("/api/admin/telegram/test", { method: "POST" });
      const result = (await response.json()) as { success: boolean; message?: string; error?: string };
      if (!response.ok || !result.success) throw new Error(result.error || "Sinov xabari yuborilmadi");
      setStatus(result.message || "Sinov xabari muvaffaqiyatli yuborildi.");
    } catch (testError) {
      setError(testError instanceof Error ? testError.message : "Botni sinab bo‘lmadi");
    } finally {
      setTesting(false);
    }
  }

  async function saveShop(shop: ShopSetting) {
    setSavingShop(shop.clientId);
    setStatus("");
    setError("");
    try {
      const response = await fetch(`/api/admin/telegram/clients/${shop.clientId}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          chatId: shop.chatId,
          eventTypes: shop.eventTypes,
          backupMode: shop.backupMode,
          backupTime: shop.backupTime,
        }),
      });
      if (!response.ok) throw new Error(await responseError(response, `${shop.name} sozlamalari saqlanmadi`));
      setStatus(`${shop.name} Telegram sozlamalari saqlandi.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : `${shop.name} sozlamalari saqlanmadi`);
    } finally {
      setSavingShop(null);
    }
  }

  if (loading)
    return (
      <p role="status" className="text-muted-foreground">
        Telegram sozlamalari yuklanmoqda…
      </p>
    );
  if (!bot)
    return (
      <p role="alert" className="text-destructive">
        {error || "Sozlamalarni ko‘rsatib bo‘lmadi."}
      </p>
    );

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Telegram sozlamalari</h1>
        <p className="text-muted-foreground text-sm">
          Bot, superadmin xabarlari va har bir do‘kon uchun alohida sozlamalarni boshqaring.
        </p>
        <p className="rounded-md border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-sm" role="note">
          Muhim: qarzdorlarga xabar yuborilmaydi. Telegram xabarlari faqat sozlangan administrator chatlariga
          yuboriladi.
        </p>
      </header>

      <div aria-live="polite" aria-atomic="true" className="min-h-5 text-sm">
        {status ? <p className="text-emerald-700 dark:text-emerald-400">{status}</p> : null}
        {error ? (
          <p className="text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Bot va superadmin chat</CardTitle>
          <CardDescription>
            {bot.configured
              ? `Token saqlangan${bot.botUsername ? ` · @${bot.botUsername}` : ""}. Xavfsizlik uchun token qayta ko‘rsatilmaydi.`
              : "Bot tokeni hali sozlanmagan."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={saveBot}>
            <div>
              <label htmlFor="telegram-token" className="text-sm font-medium">
                Bot tokeni
              </label>
              <Input
                id="telegram-token"
                type="password"
                autoComplete="new-password"
                spellCheck={false}
                value={token}
                onChange={(event) => setToken(event.target.value)}
                placeholder={
                  bot.configured ? "Tokenni almashtirish uchun yangisini kiriting" : "BotFather bergan tokenni kiriting"
                }
                className={inputClass}
                aria-describedby="telegram-token-help"
              />
              <p id="telegram-token-help" className="text-muted-foreground mt-1 text-xs">
                Saqlashdan oldin token Telegram orqali tekshiriladi. Bo‘sh qoldirilsa, joriy token saqlanib qoladi.
              </p>
            </div>
            <div>
              <label htmlFor="superadmin-chat-id" className="text-sm font-medium">
                Superadmin chat ID
              </label>
              <Input
                id="superadmin-chat-id"
                inputMode="numeric"
                value={bot.superadminChatId}
                onChange={(event) => setBot({ ...bot, superadminChatId: event.target.value })}
                placeholder="Masalan: 123456789 yoki -1001234567890"
                className={inputClass}
              />
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-primary mt-0.5 size-4"
                checked={bot.enabled}
                onChange={(event) => setBot({ ...bot, enabled: event.target.checked })}
              />
              <span>Telegram jo‘natmalarini yoqish</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={savingBot}>
                {savingBot ? "Saqlanmoqda…" : "Bot sozlamalarini saqlash"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={testBot}
                disabled={!bot.configured || !bot.superadminChatId || testing}
              >
                {testing ? "Sinov yuborilmoqda…" : "Botga sinov xabari yuborish"}
              </Button>
              {bot.configured ? (
                <Button type="button" variant="destructive" onClick={deleteBotToken} disabled={savingBot}>
                  Tokenni o‘chirish
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <section aria-labelledby="shops-heading" className="space-y-4">
        <div>
          <h2 id="shops-heading" className="text-xl font-semibold">
            Do‘konlar Telegram sozlamalari
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Hodisalar har bir do‘kon chatiga yuboriladigan admin bildirishnomalarini belgilaydi. Zaxira yuborish vaqti
            24 soat formatida.
          </p>
        </div>
        {shops.length === 0 ? <p className="text-muted-foreground text-sm">Do‘konlar topilmadi.</p> : null}
        {shops.map((shop) => {
          const headingId = `shop-${shop.clientId}-heading`;
          return (
            <Card key={shop.clientId}>
              <CardHeader>
                <CardTitle id={headingId}>
                  {shop.name}
                  {shop.active ? "" : " · nofaol"}
                </CardTitle>
                <CardDescription>Do‘kon ID: {shop.clientId}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label htmlFor={`shop-${shop.clientId}-chat`} className="text-sm font-medium">
                      Do‘kon Telegram chat ID
                    </label>
                    <Input
                      id={`shop-${shop.clientId}-chat`}
                      inputMode="numeric"
                      value={shop.chatId}
                      onChange={(event) => updateShop(shop.clientId, { chatId: event.target.value })}
                      placeholder="Chat ID yoki bo‘sh qoldiring"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor={`shop-${shop.clientId}-backup-mode`} className="text-sm font-medium">
                      Tungi zaxira nusxa
                    </label>
                    <select
                      id={`shop-${shop.clientId}-backup-mode`}
                      className="border-input bg-background focus-visible:ring-ring mt-1.5 h-9 w-full rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
                      value={shop.backupMode}
                      onChange={(event) =>
                        updateShop(shop.clientId, { backupMode: event.target.value as TelegramBackupMode })
                      }
                    >
                      {TELEGRAM_BACKUP_MODES.map((mode) => (
                        <option key={mode} value={mode}>
                          {TELEGRAM_BACKUP_MODE_LABELS[mode]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`shop-${shop.clientId}-backup-time`} className="text-sm font-medium">
                      Zaxira vaqti
                    </label>
                    <Input
                      id={`shop-${shop.clientId}-backup-time`}
                      type="time"
                      value={shop.backupTime}
                      onChange={(event) => updateShop(shop.clientId, { backupTime: event.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium">Telegram hodisalari</legend>
                    {TELEGRAM_EVENT_TYPES.map((eventType) => {
                      const checkboxId = `shop-${shop.clientId}-${eventType}`;
                      return (
                        <label key={eventType} htmlFor={checkboxId} className="flex items-start gap-2 text-sm">
                          <input
                            id={checkboxId}
                            type="checkbox"
                            className="accent-primary mt-0.5 size-4"
                            checked={shop.eventTypes.includes(eventType)}
                            onChange={(event) => {
                              const next = event.target.checked
                                ? [...shop.eventTypes, eventType]
                                : shop.eventTypes.filter((item) => item !== eventType);
                              updateShop(shop.clientId, { eventTypes: next });
                            }}
                          />
                          <span>{TELEGRAM_EVENT_LABELS[eventType]}</span>
                        </label>
                      );
                    })}
                  </fieldset>
                </div>
                <div className="mt-5">
                  <Button
                    type="button"
                    onClick={() => void saveShop(shop)}
                    disabled={savingShop === shop.clientId}
                    aria-describedby={headingId}
                  >
                    {savingShop === shop.clientId ? "Saqlanmoqda…" : "Do‘kon sozlamalarini saqlash"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </section>
    </div>
  );
}
