import { describe, expect, it } from "vitest";

import { IdpAlias } from "../../../src/domain/shared/idp-alias.js";
import { RoleName } from "../../../src/domain/shared/role-name.js";
import { KeycloakAdminClient } from "../../../src/infrastructure/keycloak/admin-client.js";
import { KeycloakAuthenticationRepository } from "../../../src/infrastructure/keycloak/authentication-repository.js";
import { KeycloakIdentityProviderRepository } from "../../../src/infrastructure/keycloak/identity-provider-repository.js";
import { KeycloakRoleRepository } from "../../../src/infrastructure/keycloak/role-repository.js";
import { FakeFetch, jsonResponse } from "../../support/fake-fetch.js";
import { StubTokenProvider } from "../../support/stub-token-provider.js";

function makeClient(fetch: FakeFetch): KeycloakAdminClient {
  return new KeycloakAdminClient(
    { baseUrl: "http://kc:8080", realm: "demo-realm" },
    new StubTokenProvider(),
    fetch.fetchFn,
  );
}

describe("names placed in an admin path", () => {
  it("still reach a provider whose alias needs encoding", async () => {
    const fetch = new FakeFetch([jsonResponse({ alias: "my idp" })]);
    await new KeycloakIdentityProviderRepository(makeClient(fetch)).find(
      IdpAlias.fromString("my idp"),
    );
    expect(fetch.requests[0]?.url).toBe(
      "http://kc:8080/admin/realms/demo-realm/identity-provider/instances/my%20idp",
    );
  });

  it.each([".", ".."])("never send the dot segment %s", async (name) => {
    const fetch = new FakeFetch([]);
    const client = makeClient(fetch);
    const calls: (() => Promise<unknown>)[] = [
      () =>
        new KeycloakIdentityProviderRepository(client).delete(
          IdpAlias.fromString(name),
        ),
      () =>
        new KeycloakRoleRepository(client).findRealmRole(
          RoleName.fromString(name),
        ),
      () =>
        new KeycloakAuthenticationRepository(client).setRequiredActionEnabled(
          name,
          true,
        ),
    ];

    for (const call of calls) {
      await expect(Promise.resolve().then(call)).rejects.toThrow(
        /cannot be used in a path/,
      );
    }
    expect(fetch.requests).toHaveLength(0);
  });
});
