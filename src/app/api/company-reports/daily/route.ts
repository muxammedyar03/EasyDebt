import { NextResponse } from "next/server";

import { getApiErrorMessage } from "@/lib/errors";
import { companyDailySnapshotService } from "@/lib/services/company-daily-snapshot.service";
import { withApi } from "@/lib/security/guard";

export const GET = withApi({ permission: "company-reports.view" }, async (request, { clientId }) => {
  try {
    const dateParam = request.nextUrl.searchParams.get("date");
    const date = dateParam ? new Date(dateParam) : companyDailySnapshotService.getFirstDayOfPreviousMonth();

    if (Number.isNaN(date.getTime())) {
      return NextResponse.json({ error: "Noto'g'ri sana" }, { status: 400 });
    }

    const activity = await companyDailySnapshotService.getDayActivity(clientId, date);
    return NextResponse.json(activity);
  } catch (error) {
    console.error("Error fetching company daily report:", error);
    return NextResponse.json({ error: getApiErrorMessage(error) }, { status: 500 });
  }
});
