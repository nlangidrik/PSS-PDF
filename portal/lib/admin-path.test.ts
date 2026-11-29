import { describe, expect, it } from "vitest";
import { isAdminSection } from "./admin-path";

describe("isAdminSection", () => {
  it("matches the admin dashboard and its pages", () => {
    expect(isAdminSection("/dashboard/admin")).toBe(true);
    expect(isAdminSection("/dashboard/admin/users")).toBe(true);
  });

  it("does not match the editor, login, or the user password page", () => {
    expect(isAdminSection("/")).toBe(false);
    expect(isAdminSection("/login")).toBe(false);
    expect(isAdminSection("/dashboard")).toBe(false);
    expect(isAdminSection("/dashboard/profile/password")).toBe(false);
  });
});