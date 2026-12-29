import { describe, expect, it } from "vitest";

import { loadConfig } from "../../src/config/config.js";

const serviceAccountEnv = {
  KEYCLOAK_BASE_URL: "http://localhost:8080",
  KEYCLOAK_REALM: "demo-realm",
  AUTH_MODE: "service_account",
  KC_CLIENT_ID: "mcp-admin",
  KC_CLIENT_SECRET: "secret",
};

describe("loadConfig", () => {
  it("loads a valid service-account configuration", () => {
    const config = loadConfig(serviceAccountEnv);
    expect(config.realm).toBe("demo-realm");
    expect(config.readOnly).toBe(false);
    expect(config.allowedRealms).toEqual([]);
    expect(config.auth).toEqual({
      mode: "service_account",
      clientId: "mcp-admin",
      clientSecret: "secret",
    });
  });

  it("fails fast naming a missing required variable", () => {
    const { KEYCLOAK_BASE_URL: _omitted, ...rest } = serviceAccountEnv;
    expect(() => loadConfig(rest)).toThrow(/KEYCLOAK_BASE_URL/);
  });

  it("requires admin credentials in password mode", () => {
    expect(() =>
      loadConfig({
        KEYCLOAK_BASE_URL: "http://localhost:8080",
        KEYCLOAK_REALM: "demo-realm",
        AUTH_MODE: "password",
      }),
    ).toThrow(/KC_ADMIN/);
  });

  it("parses the realm allow-list and read-only flag", () => {
    const config = loadConfig({
      ...serviceAccountEnv,
      READ_ONLY: "true",
      ALLOWED_REALMS: "demo-realm, master",
    });
    expect(config.readOnly).toBe(true);
    expect(config.allowedRealms).toEqual(["demo-realm", "master"]);
  });

  it.each(["TRUE", " true ", "True"])("turns read-only on for %j", (value) => {
    expect(
      loadConfig({ ...serviceAccountEnv, READ_ONLY: value }).readOnly,
    ).toBe(true);
  });

  it.each(["false", "FALSE", ""])("leaves read-only off for %j", (value) => {
    expect(
      loadConfig({ ...serviceAccountEnv, READ_ONLY: value }).readOnly,
    ).toBe(false);
  });

  it.each(["1", "yes", "ture"])(
    "refuses to start on the unknown read-only value %j",
    (value) => {
      expect(() =>
        loadConfig({ ...serviceAccountEnv, READ_ONLY: value }),
      ).toThrow(/READ_ONLY/);
    },
  );

  it("refuses an allow-list that names no realm", () => {
    expect(() =>
      loadConfig({ ...serviceAccountEnv, ALLOWED_REALMS: " , " }),
    ).toThrow(/ALLOWED_REALMS/);
  });
});
