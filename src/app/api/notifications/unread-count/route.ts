import { NextResponse } from "next/server";

import { getApiErrorMessage } from "@/lib/errors";
import { buildHeaderNotificationsWhere } from "@/lib/notifications/header-query";
import { notificationRepository } from "@/entities/notification/api";
import { withApi } from "@/lib/security/guard";

export const GET = withApi({ permission: "notifications.view" }, async (_request, { session, clientId }) => {
  try {
    const count = await notificationRepository.count(buildHeaderNotificationsWhere(clientId, session.userId, true));

    return NextResponse.json({ count });
  } catch (error) {
    console.error("Error fetching unread notification count:", error);
    return NextResponse.json({ error: getApiErrorMessage(error) }, { status: 500 });
  }
});
