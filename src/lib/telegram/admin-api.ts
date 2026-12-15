type TelegramApiResult = {
  ok?: boolean;
  result?: { username?: string };
};

async function callTelegram(
  token: string,
  method: string,
  body?: Record<string, string>,
): Promise<TelegramApiResult | null> {
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: body ? "POST" : "GET",
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    const result: unknown = await response.json();
    if (!response.ok || !result || typeof result !== "object" || (result as TelegramApiResult).ok !== true) return null;
    return result as TelegramApiResult;
  } catch {
    // Network exceptions can contain the request URL (and therefore the token); never return or log them.
    return null;
  }
}

export async function validateTelegramBotToken(token: string): Promise<{ valid: boolean; username: string | null }> {
  if (!/^\d{5,15}:[A-Za-z0-9_-]{20,120}$/.test(token)) return { valid: false, username: null };
  const result = await callTelegram(token, "getMe");
  const username = result?.result?.username;
  return result
    ? { valid: true, username: typeof username === "string" ? username : null }
    : { valid: false, username: null };
}

export async function sendTelegramTestMessage(token: string, chatId: string): Promise<boolean> {
  const result = await callTelegram(token, "sendMessage", {
    chat_id: chatId,
    text: "EasyDebt Telegram sinov xabari. Bot sozlamalari muvaffaqiyatli ishlayapti.",
    disable_web_page_preview: "true",
  });
  return Boolean(result);
}
