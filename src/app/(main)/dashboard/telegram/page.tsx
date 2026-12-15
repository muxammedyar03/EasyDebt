import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth";

import { TelegramSettings } from "./_components/telegram-settings.client";

export default async function TelegramAdminPage() {
  const session = await getSession();
  if (!session) redirect("/auth/login?reason=session_expired");
  if (session.role !== "SUPER_ADMIN") redirect("/dashboard/default");

  return <TelegramSettings />;
}
