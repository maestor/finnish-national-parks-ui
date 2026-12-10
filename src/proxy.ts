import { type NextRequest, NextResponse } from "next/server";
import { appRoutes } from "./lib/routes";
import { getSessionCookieName, hasValidAdminSession } from "./lib/session-auth";

export const config = {
  matcher: ["/hallinta/:path*", "/control-panel/:path*"],
};

export const proxy = async (request: NextRequest) => {
  const token = request.cookies.get(getSessionCookieName())?.value;
  if (!(await hasValidAdminSession(token))) {
    return NextResponse.redirect(new URL(appRoutes.login, request.url));
  }

  return NextResponse.next();
};
