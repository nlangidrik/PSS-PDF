import { describe, expect, it } from "vitest";
import {
  isPortalAdmin,
  parsePortalSession,
  portalDisplayName,
} from "@editor/hooks/usePortalSession";

describe("portal session", () => {
  it("reads the name, email, photo, and role", () => {
    const user = parsePortalSession({
      user: {
        name: "Noah Langidrik",
        email: "nlangidrik@pss.edu.mh",
        image: "https://photo.example/noah.jpg",
        role: "ADMIN",
      },
    });
    expect(user).toEqual({
      name: "Noah Langidrik",
      email: "nlangidrik@pss.edu.mh",
      image: "https://photo.example/noah.jpg",
      role: "ADMIN",
    });
    expect(portalDisplayName(user!)).toBe("Noah Langidrik");
    expect(isPortalAdmin(user?.role)).toBe(true);
  });

  it("uses the mailbox name when Google sent no display name", () => {
    const user = parsePortalSession({
      user: { email: "nlangidrik@pss.edu.mh", role: "USER" },
    });
    expect(portalDisplayName(user!)).toBe("nlangidrik");
    expect(isPortalAdmin("USER")).toBe(false);
  });

  it("treats an empty or failed body as no session", () => {
    expect(parsePortalSession({})).toBeNull();
    expect(parsePortalSession(null)).toBeNull();
    expect(parsePortalSession({ user: {} })).toBeNull();
  });
});
