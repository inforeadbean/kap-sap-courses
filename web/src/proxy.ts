import { NextResponse, type NextRequest } from "next/server";
import { SITE_ONLY } from "./lib/site-only";

const SESSION_COOKIE = "rb_session";

/**
 * Optimistic auth gate only (cookie presence). Role checks happen in the data layer
 * (requireUser / requireRole) and, ultimately, in the Laravel API.
 */
export function proxy(req: NextRequest) {
  const hasSession = req.cookies.has(SESSION_COOKIE);
  const { pathname, search } = req.nextUrl;

  // Website-only launch: the portal and admin are closed until the backend is live (lib/site-only.ts).
  if (SITE_ONLY) return NextResponse.redirect(new URL("/", req.url));

  const redirectTo = (login: string) => {
    const url = new URL(login, req.url);
    url.searchParams.set("redirect", pathname + search);
    return NextResponse.redirect(url);
  };

  if ((pathname.startsWith("/student") || pathname === "/complete-profile") && !hasSession) return redirectTo("/login");
  if (pathname.startsWith("/admin") && pathname !== "/admin/login" && !hasSession) return redirectTo("/admin/login");

  if ((pathname === "/login" || pathname === "/register") && hasSession) {
    const to = req.nextUrl.searchParams.get("redirect");
    const safe = to && to.startsWith("/") && !to.startsWith("//") && !to.startsWith("/\\") ? to : "/student";
    return NextResponse.redirect(new URL(safe, req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/student/:path*", "/complete-profile", "/admin/:path*", "/admin", "/login", "/register"],
};
