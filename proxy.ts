import { NextRequest, NextResponse } from "next/server";
import { checkAuth } from "@/lib/admin";

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) {
    if (!["GET","HEAD","OPTIONS"].includes(request.method) &&
        ["cross-site","same-site"].includes(request.headers.get("sec-fetch-site") ?? "")) {
      return NextResponse.json({success:false,message:"Use the institute website to submit this form."},{status:403});
    }
    return NextResponse.next();
  }
  if (request.nextUrl.pathname === "/admin/login" || await checkAuth(request)) {
    return NextResponse.next();
  }
  return NextResponse.redirect(new URL("/admin/login", request.url));
}

export const config = { matcher: ["/admin/:path*","/api/:path*"] };
