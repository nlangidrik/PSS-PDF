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

function editorHome(nextAuthUrl: string): string {
  return `${nextAuthOrigin(nextAuthUrl)}/`;
}

/** Login and logout stay on the portal. Every other portal page is not a sign-in target. */
function isPortalAppReturn(pathname: string): boolean {
  const bare =
    pathname === "/portal" ? "/" : pathname.startsWith("/portal/") ? pathname.slice("/portal".length) : pathname;
  if (bare === "/login" || bare.startsWith("/login/") || bare === "/logout" || bare.startsWith("/logout/")) {
    return false;
  }
  if (pathname === "/portal" || pathname.startsWith("/portal/")) return true;
  return APP_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

function isSafeRelative(value: string): boolean {
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") && !value.includes("://");
}

function isAppPath(pathname: string): boolean {
  if (pathname === "/portal" || pathname.startsWith("/portal/")) return true;
  return APP_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

/**
 * Same-origin return target after sign-in.
 * Editor paths stay on the site origin. Login and logout stay under the portal base.
 * Any other portal page, and anything off-origin, becomes the editor at `/`.
 * NEXTAUTH_URL ends in /api/auth, so that suffix is removed before an in-app URL is built.
 */
export function resolveCallbackUrl(raw: string | null | undefined, nextAuthUrl: string): string {
  const fallback = editorHome(nextAuthUrl);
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

  if (isPortalAppReturn(pathname)) return fallback;

  if (pathname === "/portal" || pathname.startsWith("/portal/")) {
    return `${origin}${pathname}${suffix}`;
  }

  if (isAppPath(pathname)) {
    return `${portalBase(nextAuthUrl)}${pathname}${suffix}`;
  }

  return `${origin}${pathname}${suffix}`;
}
