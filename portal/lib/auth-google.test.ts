import { beforeEach, describe, expect, it, vi } from "vitest";

const findUnique = vi.fn();
const create = vi.fn();
const update = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique,
      create,
      update,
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

function googleAttempt(email: string, verified = true) {
  return {
    user: { id: "1", email },
    account: { provider: "google", type: "oauth" as const, providerAccountId: "google-1" },
    profile: { email, email_verified: verified, name: "Staff" },
    credentials: undefined,
  };
}

describe("google sign-in roles", () => {
  beforeEach(() => {
    findUnique.mockReset();
    create.mockReset();
    update.mockReset();
    create.mockResolvedValue({ id: "new" });
    update.mockResolvedValue({ id: "existing" });
    process.env.GOOGLE_CLIENT_ID = "client";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    process.env.ALLOWED_GOOGLE_DOMAIN = "pss.edu.mh";
    process.env.BOOTSTRAP_ADMIN_EMAILS = " admin@pss.edu.mh , lead@pss.edu.mh ";
    delete process.env.ENABLE_PASSWORD_LOGIN;
  });

  it("creates a listed account as ADMIN", async () => {
    findUnique.mockResolvedValue(null);
    const { authOptions } = await loadAuth();
    const allowed = await authOptions.callbacks?.signIn?.(googleAttempt("Admin@pss.edu.mh"));
    expect(allowed).toBe(true);
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({ email: "admin@pss.edu.mh", role: "ADMIN" }),
    });
  });

  it("creates every other PSS account as USER", async () => {
    findUnique.mockResolvedValue(null);
    const { authOptions } = await loadAuth();
    const allowed = await authOptions.callbacks?.signIn?.(googleAttempt("teacher@pss.edu.mh"));
    expect(allowed).toBe(true);
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({ email: "teacher@pss.edu.mh", role: "USER" }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it("upgrades an existing listed account to ADMIN", async () => {
    findUnique.mockResolvedValue({
      id: "u",
      email: "lead@pss.edu.mh",
      name: "Lead",
      role: "USER",
      isActive: true,
      deletedAt: null,
    });
    const { authOptions } = await loadAuth();
    const allowed = await authOptions.callbacks?.signIn?.(googleAttempt("lead@pss.edu.mh"));
    expect(allowed).toBe(true);
    expect(create).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith({
      where: { email: "lead@pss.edu.mh" },
      data: { role: "ADMIN" },
    });
  });

  it("leaves an existing admin unchanged", async () => {
    findUnique.mockResolvedValue({
      id: "u",
      email: "admin@pss.edu.mh",
      name: "Admin",
      role: "ADMIN",
      isActive: true,
      deletedAt: null,
    });
    const { authOptions } = await loadAuth();
    await authOptions.callbacks?.signIn?.(googleAttempt("admin@pss.edu.mh"));
    expect(update).not.toHaveBeenCalled();
  });

  it("copies the role and Google photo onto the session", async () => {
    const { authOptions } = await loadAuth();
    const session = await authOptions.callbacks?.session?.({
      session: {
        user: { name: "Ada", email: "ada@pss.edu.mh" },
        expires: "2099-01-01T00:00:00.000Z",
      },
      token: {
        name: "Ada",
        email: "ada@pss.edu.mh",
        role: "ADMIN",
        picture: "https://photo.example/ada.jpg",
        sub: "ada",
      },
    });
    expect(session?.user).toEqual(
      expect.objectContaining({
        role: "ADMIN",
        image: "https://photo.example/ada.jpg",
        email: "ada@pss.edu.mh",
      }),
    );
  });

  it("refuses an account outside the PSS domain", async () => {
    const { authOptions } = await loadAuth();
    const allowed = await authOptions.callbacks?.signIn?.(googleAttempt("person@gmail.com"));
    expect(allowed).toBe(false);
    expect(findUnique).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });
});
