import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isEmployeePage = pathname.startsWith("/employee");
  const isAdminPage = pathname.startsWith("/admin");
  const isLoginPage = pathname === "/login";

  if (!isEmployeePage && !isAdminPage && !isLoginPage) {
    return NextResponse.next();
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (isLoginPage) {
    if (session) {
      const target = session.role === "ADMIN" ? "/admin" : "/employee";
      return NextResponse.redirect(new URL(target, req.url));
    }
    return NextResponse.next();
  }

  if (!session) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdminPage && session.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/employee", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/employee/:path*", "/admin/:path*"],
};
