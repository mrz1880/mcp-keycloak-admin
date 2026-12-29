// Security guarantees found broken by an audit, each through the real MCP path.
import { afterEach, beforeEach, expect, it } from "vitest";

import { type AppConfig, loadConfig } from "../../src/config/config.js";
import { callTool, FakeKeycloak, visibleTools } from "./fake-keycloak.js";

const ALICE = "11111111-1111-4111-8111-111111111111";
const MALLORY = "22222222-2222-4222-8222-222222222222";
const GROUP = "33333333-3333-4333-8333-333333333333";

const alice = {
  id: ALICE,
  username: "alice",
  email: "alice@example.com",
  enabled: true,
};
// Keycloak 26.0.5 accepts this address: its validator needs no dot in a domain.
const mallory = {
  id: MALLORY,
  username: "mallory",
  email: "mallory@localhost",
  enabled: true,
};

const app = {
  id: "44444444-4444-4444-8444-444444444444",
  clientId: "app",
  name: "App",
};

let keycloak: FakeKeycloak;
let config: AppConfig;

beforeEach(async () => {
  keycloak = new FakeKeycloak(
    new Map([
      ["demo-realm", { users: [{ ...alice }], clients: [app], idps: [] }],
      [
        "other-realm",
        {
          users: [],
          clients: [{ ...app, name: "other-realm-payroll" }],
          idps: [{ alias: "other-realm-saml", providerId: "saml" }],
        },
      ],
    ]),
  );
  config = {
    baseUrl: await keycloak.start(),
    realm: "demo-realm",
    readOnly: false,
    allowedRealms: ["demo-realm"],
    auth: {
      mode: "password",
      username: "admin",
      password: "test",
      adminRealm: "master",
    },
  };
});

afterEach(async () => {
  await keycloak.stop();
});

it("test_security_idp_delete_only_deletes_identity_providers", async () => {
  for (const alias of [`../../users/${ALICE}`, "../../../other-realm"]) {
    await callTool(config, "keycloak_idp_delete", { alias, confirm: true });
  }

  expect({
    users: keycloak.realms.get("demo-realm")?.users.map((u) => u.username),
    realms: [...keycloak.realms.keys()],
  }).toEqual({ users: ["alice"], realms: ["demo-realm", "other-realm"] });
});

it("test_security_idp_get_stays_in_the_allowed_realm", async () => {
  const text = await callTool(
    { ...config, readOnly: true },
    "keycloak_idp_get",
    {
      alias:
        "../../../other-realm/identity-provider/instances/other-realm-saml",
    },
  );

  expect(text).not.toContain('\\"providerId\\": \\"saml\\"');
});

it("test_security_idp_mappers_stay_in_the_allowed_realm", async () => {
  const text = await callTool(
    { ...config, readOnly: true },
    "keycloak_idp_mappers_list",
    { alias: "../../../other-realm/clients?x=" },
  );

  expect(text).not.toContain("other-realm-payroll");
});

it("test_security_read_only_is_never_silently_ignored", async () => {
  const exposed: string[] = [];
  for (const value of ["TRUE", "1"]) {
    let parsed: AppConfig;
    try {
      parsed = loadConfig({
        KEYCLOAK_BASE_URL: config.baseUrl,
        KEYCLOAK_REALM: "demo-realm",
        AUTH_MODE: "service_account",
        KC_CLIENT_ID: "mcp-admin",
        KC_CLIENT_SECRET: "test",
        READ_ONLY: value,
      });
    } catch {
      continue; // Refusing to start on an unknown value is a valid fix.
    }
    if ((await visibleTools(parsed)).includes("keycloak_user_delete")) {
      exposed.push(value);
    }
  }

  expect(exposed).toEqual([]);
});

it("test_security_unconfirmed_operation_returns_its_impact", async () => {
  const text = await callTool(config, "keycloak_user_delete", {
    id: ALICE,
    username: "alice",
  });

  expect(text).toContain("alice@example.com");
});

it("test_security_read_only_never_reveals_a_client_secret", async () => {
  const text = await callTool(
    { ...config, readOnly: true },
    "keycloak_client_get_secret",
    { clientId: "app", reveal: true },
  );

  expect(text).not.toContain("stored-test-value");
});

it("reveals a client secret on request outside read-only mode", async () => {
  expect(
    await callTool(config, "keycloak_client_get_secret", {
      clientId: "app",
      reveal: true,
    }),
  ).toContain("stored-test-value");
});

it.each([
  ["keycloak_user_reset_password", { id: ALICE, password: "x" }, "alice"],
  ["keycloak_user_logout", { id: ALICE }, "2 active session"],
  ["keycloak_user_role_unassign", { userId: ALICE, role: "auditor" }, "loses"],
  [
    "keycloak_user_client_role_unassign",
    { userId: ALICE, clientId: "app", role: "auditor" },
    "loses",
  ],
  ["keycloak_client_regenerate_secret", { clientId: "app" }, "old secret"],
  ["keycloak_client_delete", { clientId: "app" }, "Irreversible"],
  [
    "keycloak_client_scope_unassign",
    { clientId: "app", scope: "profile" },
    "stops emitting",
  ],
  [
    "keycloak_group_member_remove",
    { groupId: GROUP, userId: ALICE },
    "loses every role",
  ],
  ["keycloak_group_delete", { id: GROUP }, "sub-groups"],
  ["keycloak_idp_delete", { alias: "google" }, "can no longer log in"],
])("%s returns its impact when unconfirmed", async (name, args, impact) => {
  expect(await callTool(config, name, args)).toContain(impact);
});

it("names the user who would lose a realm role", async () => {
  expect(
    await callTool(config, "keycloak_user_role_unassign", {
      userId: ALICE,
      role: "auditor",
    }),
  ).toContain("Remove role auditor from user alice");
});

it("names the user who would lose a client role", async () => {
  expect(
    await callTool(config, "keycloak_user_client_role_unassign", {
      userId: ALICE,
      clientId: "app",
      role: "auditor",
    }),
  ).toContain("Remove client role auditor (client app) from user alice");
});

it("names the user and the group of a membership to remove", async () => {
  expect(
    await callTool(config, "keycloak_group_member_remove", {
      groupId: GROUP,
      userId: ALICE,
    }),
  ).toContain("Remove user alice from group /staff");
});

function addMallory(): void {
  keycloak.realms.get("demo-realm")?.users.push({ ...mallory });
}

it("test_security_user_search_survives_a_dotless_email", async () => {
  addMallory();

  expect(await callTool(config, "keycloak_user_search", {})).toContain(ALICE);
});

it("test_security_group_members_survive_a_dotless_email", async () => {
  addMallory();

  expect(
    await callTool(config, "keycloak_group_members_list", { groupId: GROUP }),
  ).toContain(ALICE);
});

it("test_security_user_with_dotless_email_can_be_read", async () => {
  addMallory();

  expect(
    await callTool(config, "keycloak_user_get", { id: MALLORY }),
  ).toContain(MALLORY);
});

it("test_security_user_with_dotless_email_can_be_deleted", async () => {
  addMallory();
  await callTool(config, "keycloak_user_delete", {
    id: MALLORY,
    username: "mallory",
    confirm: true,
  });

  expect(
    keycloak.realms.get("demo-realm")?.users.map((u) => u.username),
  ).toEqual(["alice"]);
});

it("test_security_user_with_dotless_email_can_be_logged_out", async () => {
  addMallory();
  await callTool(config, "keycloak_user_logout", {
    id: MALLORY,
    confirm: true,
  });

  expect(keycloak.logouts).toEqual([MALLORY]);
});

it("test_security_user_with_dotless_email_can_be_reset", async () => {
  addMallory();
  await callTool(config, "keycloak_user_reset_password", {
    id: MALLORY,
    password: "a-new-test-password",
    confirm: true,
  });

  expect(keycloak.passwordResets).toEqual([MALLORY]);
});

// Controls: the same calls work with ordinary values, so the proofs above fail
// because of the input and not because of the stand-in.
it("deletes an ordinary user through the same path", async () => {
  await callTool(config, "keycloak_user_delete", {
    id: ALICE,
    username: "alice",
    confirm: true,
  });

  expect(keycloak.realms.get("demo-realm")?.users).toEqual([]);
});

it("lists, resets and logs out an ordinary user", async () => {
  const id = ALICE;
  const found = await callTool(config, "keycloak_user_search", {});
  const members = await callTool(config, "keycloak_group_members_list", {
    groupId: GROUP,
  });
  await callTool(config, "keycloak_user_logout", { id, confirm: true });
  await callTool(config, "keycloak_user_reset_password", {
    id,
    password: "a-new-test-password",
    confirm: true,
  });

  expect(found).toContain(ALICE);
  expect(members).toContain(ALICE);
  expect(keycloak.logouts).toEqual([ALICE]);
  expect(keycloak.passwordResets).toEqual([ALICE]);
});

it("binds a flow over MCP once confirmed", async () => {
  expect(
    await callTool(config, "keycloak_auth_flow_bind", {
      binding: "browserFlow",
      flowAlias: "my-browser",
      confirm: true,
    }),
  ).toContain("Bound realm browserFlow");
});

it("updates a flow step over MCP once confirmed", async () => {
  expect(
    await callTool(config, "keycloak_auth_flow_execution_update", {
      flowAlias: "my-browser",
      executionId: "66666666-6666-4666-8666-666666666666",
      requirement: "DISABLED",
      confirm: true,
    }),
  ).toContain("Updated execution");
});
