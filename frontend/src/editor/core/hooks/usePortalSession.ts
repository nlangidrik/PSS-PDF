import { useEffect, useState } from "react";

export interface PortalSessionUser {
  name: string | null;
  email: string | null;
  image: string | null;
  role: string | null;
}

/** Name to draw: the full name, or the mailbox name when Google sent none. */
export function portalDisplayName(user: PortalSessionUser): string | null {
  const name = user.name?.trim();
  if (name) return name;
  const local = user.email?.split("@")[0]?.trim();
  return local || null;
}

export function isPortalAdmin(role: string | null | undefined): boolean {
  return role?.trim().toLowerCase() === "admin";
}

export function parsePortalSession(body: unknown): PortalSessionUser | null {
  if (!body || typeof body !== "object" || !("user" in body)) return null;
  const user = body.user;
  if (!user || typeof user !== "object") return null;
  const record = user as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name : null;
  const email = typeof record.email === "string" ? record.email : null;
  const image =
    typeof record.image === "string" && record.image.trim()
      ? record.image
      : null;
  const role = typeof record.role === "string" ? record.role : null;
  if (!portalDisplayName({ name, email, image, role })) return null;
  return { name, email, image, role };
}

let sessionRequest: Promise<PortalSessionUser | null> | null = null;

/** One request per page load. A failure resolves to null and does not retry. */
export function loadPortalSession(): Promise<PortalSessionUser | null> {
  if (sessionRequest) return sessionRequest;
  sessionRequest = fetch("/portal/api/auth/session", {
    credentials: "same-origin",
  })
    .then(async (response) => {
      if (!response.ok) return null;
      return parsePortalSession(await response.json());
    })
    .catch(() => null);
  return sessionRequest;
}

/** Null until the portal answers, and null when there is no session. */
export function usePortalSession(): PortalSessionUser | null {
  const [user, setUser] = useState<PortalSessionUser | null>(null);
  useEffect(() => {
    let active = true;
    void loadPortalSession().then((next) => {
      if (active && next) setUser(next);
    });
    return () => {
      active = false;
    };
  }, []);
  return user;
}
