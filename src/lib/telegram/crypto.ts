import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const AAD = Buffer.from("easydebt/telegram-bot-token/v1");

function key(): Buffer {
  const configured = process.env.TELEGRAM_TOKEN_ENCRYPTION_KEY?.trim();
  if (!configured)
    throw new Error("TELEGRAM_TOKEN_ENCRYPTION_KEY must be configured before saving Telegram bot credentials");

  let raw: Buffer;
  if (/^[a-f0-9]{64}$/i.test(configured)) raw = Buffer.from(configured, "hex");
  else raw = Buffer.from(configured, "base64");
  if (raw.length !== 32) throw new Error("TELEGRAM_TOKEN_ENCRYPTION_KEY must be 32 bytes (base64 or 64-character hex)");
  return createHash("sha256").update(AAD).update(raw).digest();
}

export function encryptTelegramBotToken(token: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(AAD);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return `v1.${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${ciphertext.toString("base64url")}`;
}

export function decryptTelegramBotToken(value: string): string {
  const [version, ivText, tagText, ciphertextText, extra] = value.split(".");
  if (version !== "v1" || !ivText || !tagText || !ciphertextText || extra)
    throw new Error("Unsupported Telegram token ciphertext");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(ivText, "base64url"));
  decipher.setAAD(AAD);
  decipher.setAuthTag(Buffer.from(tagText, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertextText, "base64url")), decipher.final()]).toString("utf8");
}
