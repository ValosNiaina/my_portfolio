import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["en", "fr"];
const SESSION_COOKIE = "vn_session";

/**
 * - "/" and other unprefixed public paths → redirect to /en or /fr
 *   (saved choice first, then the browser language).
 * - /admin/* without a session cookie → /admin/login. (This is only a fast
 *   path: every admin page, action and API checks the session in the database.)
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/admin")) {
    if (pathname !== "/admin/login" && pathname !== "/admin/setup" && !req.cookies.get(SESSION_COOKIE)) {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
    return NextResponse.next();
  }

  // private client review pages: no locale prefix (the link is the access key)
  if (pathname.startsWith("/review/")) return NextResponse.next();

  const first = pathname.split("/")[1];
  if (LOCALES.includes(first)) return NextResponse.next();

  const saved = req.cookies.get("NEXT_LOCALE")?.value;
  const accept = req.headers.get("accept-language") ?? "";
  const locale = saved && LOCALES.includes(saved) ? saved : /^fr\b/i.test(accept.trim()) ? "fr" : "en";
  const url = req.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // skip API routes, Next internals, uploads and any file with an extension
  matcher: ["/((?!api|_next|uploads|.*\\..*).*)"],
};
