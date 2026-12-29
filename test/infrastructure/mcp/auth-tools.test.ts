import { describe, expect, it } from "vitest";

import { ToolAccessPolicy } from "../../../src/domain/policy/tool-access-policy.js";
import type { ConfirmerFactory } from "../../../src/infrastructure/mcp/confirmation/confirmer-factory.js";
import { buildAuthTools } from "../../../src/infrastructure/mcp/auth-tools.js";
import { filterTools } from "../../../src/infrastructure/mcp/tool-registry.js";
import { COOKIE, repositoryWithSteps } from "../../support/flow-executions.js";
import { InMemoryAuthenticationRepository } from "../../support/in-memory-authentication-repository.js";

const confirmers: ConfirmerFactory = {
  create: (providedConfirm: boolean) => ({
    confirm: () => Promise.resolve(providedConfirm),
  }),
};

describe("authentication tools", () => {
  it("keeps only read tools under the read-only policy", () => {
    const tools = buildAuthTools({
      authenticationRepository: new InMemoryAuthenticationRepository(),
      confirmers,
    });
    expect(
      filterTools(tools, ToolAccessPolicy.of(true)).map((tool) => tool.name),
    ).toEqual([
      "keycloak_auth_flows_list",
      "keycloak_auth_flow_executions_list",
      "keycloak_auth_authenticator_providers_list",
      "keycloak_auth_required_actions_list",
    ]);
  });

  it("set-enabled handler toggles a required action", async () => {
    const repo = new InMemoryAuthenticationRepository();
    const tools = buildAuthTools({
      authenticationRepository: repo,
      confirmers,
    });
    const toggle = tools.find(
      (tool) => tool.name === "keycloak_auth_required_action_set_enabled",
    );

    const result = await toggle!.handler({
      alias: "VERIFY_EMAIL",
      enabled: false,
    });

    expect(result.content[0]?.text).toContain("disabled");
    expect(repo.toggled[0]?.enabled).toBe(false);
  });

  it("delete handler passes the confirmation through", async () => {
    const repo = repositoryWithSteps();
    const del = buildAuthTools({
      authenticationRepository: repo,
      confirmers,
    }).find((tool) => tool.name === "keycloak_auth_flow_execution_delete");
    const args = { flowAlias: "my-browser", executionId: COOKIE };

    const skipped = await del!.handler(args);
    expect(skipped.content[0]?.text).toContain("Not deleted");
    expect(repo.deletedExecutions).toEqual([]);

    const deleted = await del!.handler({ ...args, confirm: true });
    expect(deleted.content[0]?.text).toContain("Deleted");
    expect(repo.deletedExecutions).toEqual([COOKIE]);
  });

  it("refuses to name a copied flow with a blank", async () => {
    const repo = new InMemoryAuthenticationRepository();
    const copy = buildAuthTools({
      authenticationRepository: repo,
      confirmers,
    }).find((tool) => tool.name === "keycloak_auth_flow_copy");

    await expect(
      (async () => copy!.handler({ flowAlias: "browser", newName: " " }))(),
    ).rejects.toThrow("FlowAlias cannot be empty");
  });

  it("refuses an execution id that is not a UUID", async () => {
    const raise = buildAuthTools({
      authenticationRepository: new InMemoryAuthenticationRepository(),
      confirmers,
    }).find(
      (tool) => tool.name === "keycloak_auth_flow_execution_raise_priority",
    );

    await expect(
      (async () => raise!.handler({ executionId: ".." }))(),
    ).rejects.toThrow("ExecutionId must be a valid UUID");
  });
});
