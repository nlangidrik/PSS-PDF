import { describe, expect, it } from "vitest";
import { resolveCallbackUrl } from "./callback-url";

const authUrl = "https://pdf.pss.edu.mh/portal/api/auth";

describe("resolveCallbackUrl", () => {
  it("builds the dashboard from the portal base, not the auth API path", () => {
    expect(resolveCallbackUrl(null, authUrl)).toBe("https://pdf.pss.edu.mh/portal/dashboard");
  });

  it("keeps editor paths on the site origin", () => {
    expect(resolveCallbackUrl("/", authUrl)).toBe("https://pdf.pss.edu.mh/");
    expect(resolveCallbackUrl("/api/v1/misc/compress-pdf", authUrl)).toBe(
      "https://pdf.pss.edu.mh/api/v1/misc/compress-pdf",
    );
  });

  it("keeps portal paths under the portal base", () => {
    expect(resolveCallbackUrl("/dashboard/admin", authUrl)).toBe(
      "https://pdf.pss.edu.mh/portal/dashboard/admin",
    );
    expect(resolveCallbackUrl("/portal/login?callbackUrl=%2F", authUrl)).toBe(
      "https://pdf.pss.edu.mh/portal/login?callbackUrl=%2F",
    );
    expect(resolveCallbackUrl("/portal/login?signedOut=1", authUrl)).toBe(
      "https://pdf.pss.edu.mh/portal/login?signedOut=1",
    );
    expect(resolveCallbackUrl("/login?signedOut=1", authUrl)).toBe(
      "https://pdf.pss.edu.mh/portal/login?signedOut=1",
    );
  });

  it("rejects a different origin", () => {
    expect(resolveCallbackUrl("https://evil.example/dashboard", authUrl)).toBe(
      "https://pdf.pss.edu.mh/portal/dashboard",
    );
  });

  it("still works when NEXTAUTH_URL has no /api/auth suffix", () => {
    expect(resolveCallbackUrl("/dashboard", "http://localhost:3002/portal")).toBe(
      "http://localhost:3002/portal/dashboard",
    );
  });
});
