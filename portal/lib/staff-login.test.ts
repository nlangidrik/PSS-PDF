import { afterEach, describe, expect, it } from "vitest";
import { passwordLoginEnabled, staffPasswordLoginEnabled } from "./staff-login";

const original = process.env.ENABLE_PASSWORD_LOGIN;

afterEach(() => {
  if (original === undefined) delete process.env.ENABLE_PASSWORD_LOGIN;
  else process.env.ENABLE_PASSWORD_LOGIN = original;
});

describe("passwordLoginEnabled", () => {
  it("is off when the variable is unset", () => {
    delete process.env.ENABLE_PASSWORD_LOGIN;
    expect(passwordLoginEnabled()).toBe(false);
    expect(staffPasswordLoginEnabled()).toBe(false);
  });

  it("is off for any value other than true", () => {
    for (const value of ["false", "", "yes", "1", "TRUE"]) {
      process.env.ENABLE_PASSWORD_LOGIN = value;
      expect(passwordLoginEnabled()).toBe(value === "TRUE");
    }
  });

  it("is on only for true, ignoring case and surrounding space", () => {
    process.env.ENABLE_PASSWORD_LOGIN = " true ";
    expect(passwordLoginEnabled()).toBe(true);
  });
});
