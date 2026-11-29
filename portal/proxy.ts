import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { isAdminSection } from "@/lib/admin-path";

function editorRedirect(req: NextRequest) {
  const configured = process.env.EDITOR_PUBLIC_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return NextResponse.redirect(configured);
  }
  return NextResponse.redirect(new URL("/", req.nextUrl.origin));
}

export default async function proxy(req: NextRequest) {
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  });

  const { pathname } = req.nextUrl;
  const isPublicPath =
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/admin" ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname === "/favicon.ico" ||
    pathname === "/favicon.png" ||
    pathname.startsWith("/branding/");

  if (isPublicPath) {
    return NextResponse.next();
  }

  if (!token) {
    const login = req.nextUrl.clone();
    const callback = `${req.nextUrl.basePath}${pathname}`;
    login.pathname = "/login";
    login.search = `?callbackUrl=${encodeURIComponent(callback)}`;
    return NextResponse.redirect(login);
  }

  if (isAdminSection(pathname) && token.role !== "ADMIN") {
    return editorRedirect(req);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|favicon.png|branding/).*)"],
};
