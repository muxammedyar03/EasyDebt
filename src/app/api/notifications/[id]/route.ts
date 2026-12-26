import { NextResponse } from "next/server";

import { markNotificationAsRead } from "@/lib/notifications";
import { withApi } from "@/lib/security/guard";

export const PATCH = withApi<{ id: string }>(
  { permission: "notifications.manage" },
  async (_request, { clientId, params }) => {
    try {
      const { id } = await params;
      const notificationId = parseInt(id);

      await markNotificationAsRead(clientId, notificationId);

      return NextResponse.json({ success: true });
    } catch (error) {
      console.error("Error marking notification as read:", error);
      return NextResponse.json({ error: "Serverda xatolik yuz berdi" }, { status: 500 });
    }
  },
);
