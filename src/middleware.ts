import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const protectedPrefixes = ["/dashboard", "/pos", "/sales", "/products", "/inventory", "/stock", "/expenses", "/customers", "/suppliers", "/reports", "/staff", "/settings", "/profile"];

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (!protectedPrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return NextResponse.next();
  }
  const token = request.cookies.get("kesh_fundz_session")?.value;
  if (!token) return NextResponse.redirect(new URL("/login", request.url));
  try {
    const secret = process.env.AUTH_SESSION_SECRET;
    if (!secret && process.env.NODE_ENV === "production") return NextResponse.redirect(new URL("/login", request.url));
    await jwtVerify(token, new TextEncoder().encode(secret || "development-only-change-this-secret-before-production"));
    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL("/login", request.url));
  }
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/pos/:path*",
    "/sales/:path*",
    "/products/:path*",
    "/inventory/:path*",
    "/stock/:path*",
    "/expenses/:path*",
    "/customers/:path*",
    "/suppliers/:path*",
    "/reports/:path*",
    "/staff/:path*",
    "/settings/:path*",
    "/profile/:path*",
  ],
};
