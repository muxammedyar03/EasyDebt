import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/security/permission-access";
import { prisma } from "@/lib/prisma";
import { requireClientId, TenantError } from "@/lib/tenant";
import { NextResponse } from "next/server";
import { getVapidKeys } from "@/lib/push/vapid-keys";
import { sendPushNotification } from "@/lib/push/push-service";

/** Send a real push test to the signed-in user's registered devices. */
export async function POST() {
  try {
    const session = await getSession();
    if (session && !(await hasPermission(session, "push-settings.manage"))) {
      return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
    }
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const clientId = requireClientId(session);
    const preferences = await prisma.userPushPreferences.findUnique({
      where: { user_id: session.userId, user: { client_id: clientId } },
      select: { enabled: true },
    });
    if (!preferences?.enabled) {
      return NextResponse.json({ error: "Push notifications are not enabled for this account." }, { status: 409 });
    }

    const subscriptions = await prisma.pushSubscription.findMany({
      where: { user_id: session.userId, user: { client_id: clientId } },
      select: { id: true, endpoint: true, p256dh: true, auth: true },
    });
    if (subscriptions.length === 0) {
      return NextResponse.json(
        { error: "No subscribed devices are registered. Enable push notifications on this device first." },
        { status: 409 },
      );
    }

    try {
      getVapidKeys();
    } catch {
      return NextResponse.json({ error: "Push server is not configured: VAPID keys are missing." }, { status: 503 });
    }

    const expiredSubscriptionIds: number[] = [];
    let accepted = 0;
    let failed = 0;

    for (const subscription of subscriptions) {
      const result = await sendPushNotification(subscription, {
        title: "Test push",
        message: "Bu test xabari push serveridan yuborildi.",
        url: "/dashboard/settings/push-notifications",
        icon: "/avatars/user.png",
        badge: "/avatars/user.png",
        tag: `push-test-${Date.now()}`,
      });

      if (result === "sent") {
        accepted += 1;
      } else if (result === "expired") {
        expiredSubscriptionIds.push(subscription.id);
      } else {
        failed += 1;
      }
    }

    if (expiredSubscriptionIds.length > 0) {
      await prisma.pushSubscription.deleteMany({
        where: {
          id: { in: expiredSubscriptionIds },
          user_id: session.userId,
          user: { client_id: clientId },
        },
      });
    }

    if (accepted === 0) {
      if (expiredSubscriptionIds.length === subscriptions.length) {
        return NextResponse.json(
          { error: "All registered push subscriptions have expired. Re-enable push notifications on this device." },
          { status: 410 },
        );
      }
      return NextResponse.json(
        { error: "The push service did not accept the test. Check server configuration and try again." },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      accepted,
      attempted: subscriptions.length,
      failed: failed + expiredSubscriptionIds.length,
      message:
        failed + expiredSubscriptionIds.length > 0
          ? `Push service accepted the test for ${accepted} device(s); ${failed + expiredSubscriptionIds.length} could not be reached. Acceptance does not guarantee device delivery.`
          : `Push service accepted the test for ${accepted} device(s). Acceptance does not guarantee device delivery.`,
    });
  } catch (error) {
    if (error instanceof TenantError) {
      return NextResponse.json({ error: "Client context required" }, { status: error.status });
    }
    console.error("Error sending push test:", error);
    return NextResponse.json({ error: "Unable to send the push test." }, { status: 500 });
  }
}
