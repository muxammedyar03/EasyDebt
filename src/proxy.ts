import { NextRequest, NextResponse } from "next/server";

import { authMiddleware } from "./middleware/auth-middleware";

// Optimistic checks only: JWT signature + redirects. Authorization (permissions,
// tenant, device sessions) is enforced in the pages and API routes via
// src/lib/security/guard.ts.
export async function proxy(req: NextRequest) {
  const response = await authMiddleware(req);
  if (response) {
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/auth/v2/:path*", "/auth/login"],
};
