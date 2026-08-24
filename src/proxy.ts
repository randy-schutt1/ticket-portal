import { NextResponse, type NextRequest } from "next/server";

/**
 * Proxy runs before rendering and is deliberately kept dumb: it checks only
 * that a session cookie is PRESENT and bounces anonymous visitors to the
 * sign-in page. It never resolves the cookie to a user, because proxy code
 * cannot rely on shared server state and a role decision made here would be a
 * role decision made twice.
 *
 * Every actual permission check lives next to the data, in requireTeam /
 * requireAdmin (pages) and apiTeam / apiAdmin (routes).
 */
const PUBLIC_PATHS = ["/login", "/api/auth/login", "/api/config/branding", "/api-reference"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }
  if (request.cookies.has("portal_session")) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)"],
};
