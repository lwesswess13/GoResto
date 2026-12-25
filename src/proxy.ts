import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  checkRateLimit,
  buildRateLimitHeaders,
  RATE_LIMITS,
} from "@/lib/rate-limit";
import { SECURITY_HEADERS } from "@/lib/security-headers";
import { isSafeInternalRedirect } from "@/lib/security-guards";

function getClientIp(req: NextRequest): string {
  const vercelIp = req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return vercelIp || cfIp || realIp || forwarded || "unknown";
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  for (const { key, value } of SECURITY_HEADERS) {
    response.headers.set(key, value);
  }
  return response;
}

export const proxy = auth((req) => {
  const { nextUrl } = req;
  const clientIp = getClientIp(req);
  const pathname = nextUrl.pathname;

  // 1. Rate Limiting sur les endpoints d'authentification (5 tentatives / 15 min / IP)
  const isAuthMutation =
    req.method === "POST" &&
    (pathname === "/login" ||
      pathname === "/register" ||
      pathname.startsWith("/api/auth/callback"));

  if (isAuthMutation) {
    const rl = checkRateLimit(`auth:${clientIp}`, RATE_LIMITS.AUTH);
    if (!rl.allowed) {
      return applySecurityHeaders(
        NextResponse.json(
          {
            error:
              "Trop de tentatives de connexion. Veuillez réessayer dans quelques minutes.",
          },
          {
            status: 429,
            headers: buildRateLimitHeaders(rl),
          }
        )
      );
    }
  }

  // 2. Rate Limiting sur les mutations API (/api/* hors auth)
  if (req.method !== "GET" && req.method !== "HEAD" && pathname.startsWith("/api/")) {
    const rl = checkRateLimit(`api:${clientIp}:${pathname}`, RATE_LIMITS.API_MUTATION);
    if (!rl.allowed) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: "Trop de requêtes. Veuillez patienter avant de réessayer." },
          {
            status: 429,
            headers: buildRateLimitHeaders(rl),
          }
        )
      );
    }
  }

  // 3. Protection anti Open Redirect sur callbackUrl
  const callbackUrl = nextUrl.searchParams.get("callbackUrl");
  if (callbackUrl && !isSafeInternalRedirect(callbackUrl)) {
    const sanitizedUrl = new URL(pathname, nextUrl);
    return applySecurityHeaders(NextResponse.redirect(sanitizedUrl));
  }

  const isLoggedIn = !!req.auth;
  const userRole = req.auth?.user?.role;

  const isProRoute = pathname.startsWith("/pro") || pathname.startsWith("/dashboard");
  const isAdminRoute = pathname.startsWith("/admin");
  const isAccountRoute = pathname.startsWith("/account");

  // 4. Protection de l'espace administration GoResto
  if (isAdminRoute) {
    if (!isLoggedIn) {
      const safeTarget = isSafeInternalRedirect(pathname) ? pathname : "/admin";
      return applySecurityHeaders(
        NextResponse.redirect(
          new URL("/login?callbackUrl=" + encodeURIComponent(safeTarget), nextUrl)
        )
      );
    }
    if (userRole !== "ADMIN" && userRole !== "SUPER_ADMIN") {
      return applySecurityHeaders(NextResponse.redirect(new URL("/", nextUrl)));
    }
  }

  // 5. Protection de l'espace professionnel restaurateur
  if (isProRoute) {
    if (!isLoggedIn) {
      const safeTarget = isSafeInternalRedirect(pathname) ? pathname : "/pro";
      return applySecurityHeaders(
        NextResponse.redirect(
          new URL("/login?callbackUrl=" + encodeURIComponent(safeTarget), nextUrl)
        )
      );
    }
    if (
      userRole !== "RESTAURATEUR_OWNER" &&
      userRole !== "RESTAURATEUR_STAFF" &&
      userRole !== "SUPER_ADMIN"
    ) {
      return applySecurityHeaders(NextResponse.redirect(new URL("/", nextUrl)));
    }
  }

  // 6. Protection de l'espace client connecté
  if (isAccountRoute) {
    if (!isLoggedIn) {
      const safeTarget = isSafeInternalRedirect(pathname) ? pathname : "/account";
      return applySecurityHeaders(
        NextResponse.redirect(
          new URL("/login?callbackUrl=" + encodeURIComponent(safeTarget), nextUrl)
        )
      );
    }
  }

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-pathname", pathname);

  return applySecurityHeaders(
    NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    })
  );
});

export default proxy;

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|uploads|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
