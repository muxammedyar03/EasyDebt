import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendTelegramTestMessage, validateTelegramBotToken } from "@/lib/telegram/admin-api";
import { decryptTelegramBotToken } from "@/lib/telegram/crypto";

export async function POST() {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, error: "Tizimga kirish talab qilinadi" }, { status: 401 });
  if (session.role !== "SUPER_ADMIN")
    return NextResponse.json({ success: false, error: "Faqat superadmin uchun" }, { status: 403 });

  try {
    const config = await prisma.telegramBotConfig.findUnique({
      where: { id: 1 },
      select: { token_ciphertext: true, superadmin_chat_id: true },
    });
    if (!config?.token_ciphertext) {
      return NextResponse.json({ success: false, error: "Avval bot tokenini sozlang" }, { status: 400 });
    }
    if (!config.superadmin_chat_id) {
      return NextResponse.json({ success: false, error: "Avval superadmin chat ID sini kiriting" }, { status: 400 });
    }

    const token = decryptTelegramBotToken(config.token_ciphertext);
    const validation = await validateTelegramBotToken(token);
    if (!validation.valid) {
      return NextResponse.json(
        { success: false, error: "Bot tokeni ishlamayapti yoki Telegram bilan bog‘lanib bo‘lmadi" },
        { status: 502 },
      );
    }
    const sent = await sendTelegramTestMessage(token, config.superadmin_chat_id);
    if (!sent) {
      return NextResponse.json(
        { success: false, error: "Sinov xabarini yuborib bo‘lmadi; chat ID va bot ruxsatlarini tekshiring" },
        { status: 502 },
      );
    }
    return NextResponse.json({ success: true, message: "Sinov xabari superadmin chatiga yuborildi" });
  } catch {
    // Do not include decrypt, fetch, or request errors: they may contain sensitive credential data.
    return NextResponse.json(
      { success: false, error: "Sinov muvaffaqiyatsiz tugadi; sozlamalarni tekshiring" },
      { status: 500 },
    );
  }
}
