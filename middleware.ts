import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PRIMARY_HOST = "wwtravels.net";

/** Send preview / Vercel / www hosts to the canonical production domain. */
export function middleware(request: NextRequest) {
  const host = request.headers.get("host")?.split(":")[0]?.toLowerCase();
  if (!host) return NextResponse.next();

  const isLocal = host === "localhost" || host === "127.0.0.1";
  if (isLocal) return NextResponse.next();

  if (host === PRIMARY_HOST) return NextResponse.next();

  const shouldRedirect =
    host === `www.${PRIMARY_HOST}`
    || host.endsWith(".vercel.app")
    || host === "wings-wheelss.vercel.app";

  if (!shouldRedirect) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.protocol = "https:";
  url.host = PRIMARY_HOST;
  url.port = "";
  return NextResponse.redirect(url, 308);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|webm|woff2)$).*)",
  ],
};
