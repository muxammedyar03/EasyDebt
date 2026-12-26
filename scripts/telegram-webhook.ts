#!/usr/bin/env tsx
/**
 * Points the Telegram bot at this app's webhook (run once after deploy, and after changing the domain):
 *   npm run telegram:webhook
 * Reads TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET and NEXT_PUBLIC_APP_URL from the environment or .env.
 */
async function main() {
  try {
    process.loadEnvFile(".env");
  } catch {
    // No .env file: use the environment as it is.
  }
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  const base = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  if (!token || !secret || !base)
    throw new Error("Set TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET and NEXT_PUBLIC_APP_URL");
  if (!base.startsWith("https://")) throw new Error("Telegram webhooks need an https:// NEXT_PUBLIC_APP_URL");
  const response = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      url: `${base}/api/telegram/webhook`,
      secret_token: secret,
      allowed_updates: ["message"],
      drop_pending_updates: false,
    }),
  });
  const data = (await response.json()) as { ok: boolean; description?: string };
  if (!data.ok) throw new Error(`Telegram refused: ${data.description ?? response.status}`);
  console.log(`Webhook set: ${base}/api/telegram/webhook`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
