import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const policies = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' ${dev ? "'unsafe-eval' " : ""}https://mc.yandex.ru https://mc.yandex.com https://www.googletagmanager.com`,
    `style-src 'self' ${dev ? "'unsafe-inline'" : "'nonce-" + nonce + "'"}`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: https://mc.yandex.ru https://mc.yandex.com https://*.google-analytics.com",
    "font-src 'self'",
    "connect-src 'self' https://mc.yandex.ru https://mc.yandex.com https://*.google-analytics.com https://analytics.google.com https://www.googletagmanager.com",
    "worker-src 'self' blob:",
    "frame-src https://yandex.ru https://yandex.com",
    "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", "object-src 'none'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("x-airus-nonce", nonce);
  headers.set("Content-Security-Policy", policies);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policies);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "geolocation=(), microphone=(), camera=(), payment=()");
  if (process.env.COOKIE_SECURE !== "0" && !dev) response.headers.set("Strict-Transport-Security", "max-age=31536000");
  if (request.nextUrl.pathname.startsWith("/admin") || request.nextUrl.pathname.startsWith("/api")) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "private, no-store");
  }
  if (request.nextUrl.pathname.startsWith("/admin")) response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|images/|favicon.ico).*)"],
};
