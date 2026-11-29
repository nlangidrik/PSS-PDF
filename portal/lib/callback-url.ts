export const PROTECTED_ADMIN_EMAIL = "admin@pss.edu.mh";

const APP_ROUTES = ["/dashboard", "/admin", "/login", "/logout"];

function nextAuthOrigin(nextAuthUrl: string): string {
  return new URL(nextAuthUrl).origin;
}

/** Portal home without the NextAuth `/api/auth` suffix. */
function portalBase(nextAuthUrl: string): string {
  const url = new URL(nextAuthUrl);
  let path = url.pathname.replace(/\/$/, "");
  if (path.endsWith("/api/auth")) {
    path = path.slice(0, -"/api/auth".length);
  }
  return `${url.origin}${path}`;
}

function portalHome(nextAuthUrl: string): string {
  return `${portalBase(nextAuthUrl)}/dashboard`;
}

function isSafeRelative(value: string): boolean {
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") && !value.includes("://");
}

function isAppPath(pathname: string): boolean {
  if (pathname === "/portal" || pathname.startsWith("/portal/")) return true;
  return APP_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

/**
 * Same-origin return target for the login page.
 * Editor paths stay on the site origin. Portal paths stay under the portal base.
 * NEXTAUTH_URL ends in /api/auth, so that suffix is removed before an in-app URL is built.
 * Anything else becomes the dashboard.
 */
export function resolveCallbackUrl(raw: string | null | undefined, nextAuthUrl: string): string {
  const fallback = portalHome(nextAuthUrl);
  const origin = nextAuthOrigin(nextAuthUrl);
  if (!raw?.trim()) return fallback;

  const value = raw.trim();
  let pathname = value;
  let suffix = "";

  if (value.includes("://")) {
    try {
      const url = new URL(value);
      if (url.origin !== origin) return fallback;
      pathname = url.pathname;
      suffix = `${url.search}${url.hash}`;
    } catch {
      return fallback;
    }
  } else if (!isSafeRelative(value)) {
    return fallback;
  } else {
    const hashIndex = value.indexOf("#");
    const queryIndex = value.indexOf("?");
    const cut = [queryIndex, hashIndex].filter((index) => index >= 0).sort((a, b) => a - b)[0];
    if (cut !== undefined) {
      pathname = value.slice(0, cut);
      suffix = value.slice(cut);
    }
  }

  if (!pathname.startsWith("/")) return fallback;

  if (pathname === "/portal" || pathname.startsWith("/portal/")) {
    return `${origin}${pathname}${suffix}`;
  }

  if (isAppPath(pathname)) {
    return `${portalBase(nextAuthUrl)}${pathname}${suffix}`;
  }

  return `${origin}${pathname}${suffix}`;
}
