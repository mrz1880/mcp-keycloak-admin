import { describe, expect, it } from "vitest";

import { insecureTransportWarning } from "../../src/config/insecure-transport.js";

describe("insecureTransportWarning", () => {
  it("warns when a remote Keycloak is reached without TLS", () => {
    expect(insecureTransportWarning("http://auth.example.com")).toContain(
      "http://auth.example.com",
    );
  });

  it("stays silent over HTTPS", () => {
    expect(insecureTransportWarning("https://auth.example.com")).toBeNull();
  });

  it.each([
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    "http://127.1.2.3",
    "http://[::1]:8080",
  ])("stays silent for %s, which never leaves the machine", (baseUrl) => {
    expect(insecureTransportWarning(baseUrl)).toBeNull();
  });

  it("leaves an address it cannot parse to the first request", () => {
    expect(insecureTransportWarning("auth.example.com")).toBeNull();
  });

  it("never repeats credentials written in the address", () => {
    expect(
      insecureTransportWarning("http://admin:hunter2@auth.example.com"),
    ).not.toContain("hunter2");
  });
});
