import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/security/permission-access";
import { headers as getHeaders, cookies as getCookies } from "next/headers";
import { format } from "date-fns";
import { ru, uz } from "date-fns/locale";
import { getLocale } from "next-intl/server";
import NotificationsClient from "./_components/notifications-client";

export const dynamic = "force-dynamic";

export default async function NotificationsPage({ searchParams }: { searchParams?: Promise<Record<string, string>> }) {
  if (!(await hasPermission(await getSession(), "notifications.view")))
    redirect("/unauthorized?need=notifications.view");
  const params = (await searchParams) ?? {};
  const page = Math.max(parseInt(params.page ?? "1", 10) || 1, 1);
  const pageSize = Math.min(Math.max(parseInt(params.pageSize ?? "10", 10) || 10, 1), 50);
  const q = params.q?.trim() ?? "";
  const type = params.type?.trim();
  const readParam = params.read?.trim();
  const locale = await getLocale();
  const dateLocale = locale === "ru" ? ru : uz;

  const search = new URLSearchParams();
  search.set("page", String(page));
  search.set("pageSize", String(pageSize));
  if (q) search.set("q", q);
  if (type) search.set("type", type);
  if (readParam === "true" || readParam === "false") search.set("read", readParam);

  const hdrs = await getHeaders();
  const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host");
  const proto = hdrs.get("x-forwarded-proto") ?? (host?.includes("localhost") ? "http" : "https");
  const baseUrl = `${proto}://${host}`;

  const cookieHeader = (await getCookies()).toString();
  const res = await fetch(`${baseUrl}/api/notifications?${search.toString()}`, {
    cache: "no-store",
    headers: cookieHeader ? { cookie: cookieHeader } : undefined,
  });
  if (!res.ok) {
    throw new Error("Failed to load notifications");
  }
  const data = (await res.json()) as {
    notifications: Array<{
      id: number;
      user_id: number | null;
      debtor_id: number | null;
      type: string;
      title: string;
      message: string;
      is_read: boolean;
      created_at: string;
      debtor_external_id?: string | null;
      debtor_name?: string | null;
      debtor_total_debt?: number | null;
    }>;
    total: number;
    page: number;
    pageSize: number;
    unreadByType?: Record<string, number>;
  };

  const serialized = data.notifications.map((n) => {
    const createdAt = new Date(n.created_at);
    return {
      ...n,
      created_at: createdAt.toISOString(),
      created_at_text: format(createdAt, "yyyy-MM-dd HH:mm", { locale: dateLocale }),
    };
  });

  return (
    <Suspense>
      <NotificationsClient
        items={serialized}
        total={data.total}
        page={page}
        pageSize={pageSize}
        query={q}
        type={type}
        read={readParam}
        unreadByType={data.unreadByType ?? {}}
      />
    </Suspense>
  );
}
