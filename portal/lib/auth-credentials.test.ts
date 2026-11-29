import { beforeEach, describe, expect, it, vi } from "vitest";

const findUnique = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique,
    },
  },
}));

vi.mock("@/lib/server/audit", () => ({
  getClientIp: () => null,
  writeAuditEvent: vi.fn(),
}));

vi.mock("@/lib/request-context", () => ({
  currentRequest: () => null,
}));

async function loadAuth() {
  vi.resetModules();
  return import("./auth");
}

describe("credentials sign-in", () => {
  beforeEach(() => {
    findUnique.mockReset();
    delete process.env.ENABLE_PASSWORD_LOGIN;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
  });

  it("leaves the credentials provider unregistered and rejects a login when the flag is off", async () => {
    const { authOptions, authorizeCredentials } = await loadAuth();

    expect(authOptions.providers.some((provider) => provider.id === "credentials")).toBe(false);
    await expect(
      authorizeCredentials({ email: "admin@pss.edu.mh", password: "secret" }),
    ).resolves.toBeNull();
    expect(findUnique).not.toHaveBeenCalled();

    const allowed = await authOptions.callbacks?.signIn?.({
      user: { id: "1", email: "admin@pss.edu.mh" },
      account: null,
      credentials: { email: "admin@pss.edu.mh", password: "secret" },
      profile: undefined,
    });
    expect(allowed).toBe(false);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("registers the credentials provider when ENABLE_PASSWORD_LOGIN is true", async () => {
    process.env.ENABLE_PASSWORD_LOGIN = "true";
    const { authOptions } = await loadAuth();
    expect(authOptions.providers.some((provider) => provider.id === "credentials")).toBe(true);
  });
});
