/**
 * Minimal Telegram Bot API client. Settings come only from environment variables:
 *   TELEGRAM_BOT_TOKEN       token from @BotFather (never stored in the database or code)
 *   TELEGRAM_BOT_USERNAME    bot username without "@", for the t.me deep link (read from getMe when empty)
 *   TELEGRAM_WEBHOOK_SECRET  secret Telegram sends back in X-Telegram-Bot-Api-Secret-Token (webhook mode)
 *   TELEGRAM_UPDATES_MODE    "webhook" (default) or "polling" (the cron worker calls getUpdates; for servers
 *                            Telegram cannot reach, e.g. local development)
 */
export function telegramBotToken(): string | null {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || null;
}

export function isTelegramConfigured(): boolean {
  return telegramBotToken() !== null;
}

export function telegramUpdatesMode(): "webhook" | "polling" {
  return process.env.TELEGRAM_UPDATES_MODE?.trim() === "polling" ? "polling" : "webhook";
}

function apiBase(): string {
  // Tests point this at a local stub.
  return (process.env.TELEGRAM_API_BASE?.trim() || "https://api.telegram.org").replace(/\/$/, "");
}

export type TelegramResult<T> = { ok: true; result: T } | { ok: false; status: number; description: string };

export async function callTelegram<T>(method: string, body?: Record<string, unknown>): Promise<TelegramResult<T>> {
  const token = telegramBotToken();
  if (!token) return { ok: false, status: 0, description: "TELEGRAM_BOT_TOKEN is not set" };
  try {
    const response = await fetch(`${apiBase()}/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    const data = (await response.json().catch(() => null)) as { ok?: boolean; result?: T; description?: string } | null;
    if (response.ok && data?.ok) return { ok: true, result: data.result as T };
    return { ok: false, status: response.status, description: String(data?.description ?? response.statusText) };
  } catch {
    // Network errors can carry the request URL, which holds the token: never pass them on.
    return { ok: false, status: 0, description: "Network error" };
  }
}

let cachedUsername: string | null = null;

/** The bot's @username, for deep links. */
export async function telegramBotUsername(): Promise<string | null> {
  const configured = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "");
  if (configured) return configured;
  if (cachedUsername) return cachedUsername;
  const me = await callTelegram<{ username?: string }>("getMe");
  cachedUsername = me.ok ? (me.result.username ?? null) : null;
  return cachedUsername;
}

export function sendTelegramText(chatId: string, text: string) {
  return callTelegram<{ message_id: number }>("sendMessage", {
    chat_id: chatId,
    text: text.slice(0, 4000),
    disable_web_page_preview: true,
  });
}
