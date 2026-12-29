import { describe, expect, it } from "vitest";

import { KeycloakAdminClient } from "../../../src/infrastructure/keycloak/admin-client.js";
import { KeycloakAuthenticationRepository } from "../../../src/infrastructure/keycloak/authentication-repository.js";
import { FakeFetch, jsonResponse } from "../../support/fake-fetch.js";
import { StubTokenProvider } from "../../support/stub-token-provider.js";
import { FlowAlias } from "../../../src/domain/shared/flow-alias.js";
import { ExecutionId } from "../../../src/domain/shared/execution-id.js";

const config = { baseUrl: "http://kc:8080", realm: "demo-realm" };

function makeRepo(responses: Response[]): {
  repo: KeycloakAuthenticationRepository;
  fetch: FakeFetch;
} {
  const fetch = new FakeFetch(responses);
  const client = new KeycloakAdminClient(
    config,
    new StubTokenProvider(),
    fetch.fetchFn,
  );
  return { repo: new KeycloakAuthenticationRepository(client), fetch };
}

const STEP = "66666666-6666-4666-8666-666666666666";

describe("KeycloakAuthenticationRepository", () => {
  it("lists flows", async () => {
    const { repo } = makeRepo([
      jsonResponse([{ id: "1", alias: "browser", builtIn: true }]),
    ]);
    const flows = await repo.listFlows();
    expect(flows[0]?.alias).toBe("browser");
  });

  it("lists flow executions", async () => {
    const { repo, fetch } = makeRepo([
      jsonResponse([
        {
          id: STEP,
          displayName: "Cookie",
          requirement: "ALTERNATIVE",
          providerId: "auth-cookie",
          index: 0,
          level: 0,
        },
      ]),
    ]);
    const executions = await repo.listFlowExecutions(
      FlowAlias.fromString("browser"),
    );
    expect(executions[0]?.providerId).toBe("auth-cookie");
    expect(fetch.requests[0]?.url).toContain(
      "/authentication/flows/browser/executions",
    );
  });

  it("lists authenticator providers", async () => {
    const { repo } = makeRepo([
      jsonResponse([{ id: "auth-otp-form", displayName: "OTP Form" }]),
    ]);
    const providers = await repo.listAuthenticatorProviders();
    expect(providers[0]?.id).toBe("auth-otp-form");
  });

  it("copies a flow", async () => {
    const { repo, fetch } = makeRepo([new Response(null, { status: 201 })]);
    await repo.copyFlow(
      FlowAlias.fromString("browser"),
      FlowAlias.fromString("browser-copy"),
    );
    expect(fetch.requests[0]?.method).toBe("POST");
    expect(fetch.requests[0]?.url).toContain(
      "/authentication/flows/browser/copy",
    );
    expect(fetch.requests[0]?.body).toContain('"newName":"browser-copy"');
  });

  it("sends only the changed slot when binding a realm flow", async () => {
    const { repo, fetch } = makeRepo([new Response(null, { status: 204 })]);
    await repo.bindRealmFlow(
      "browserFlow",
      FlowAlias.fromString("browser-copy"),
    );
    expect(fetch.requests.map(({ method, body }) => [method, body])).toEqual([
      ["PUT", '{"browserFlow":"browser-copy"}'],
    ]);
  });

  it("adds an execution", async () => {
    const { repo, fetch } = makeRepo([new Response(null, { status: 201 })]);
    await repo.addExecution(
      FlowAlias.fromString("browser-copy"),
      "auth-otp-form",
    );
    expect(fetch.requests[0]?.method).toBe("POST");
    expect(fetch.requests[0]?.url).toContain(
      "/authentication/flows/browser-copy/executions/execution",
    );
    expect(fetch.requests[0]?.body).toContain('"provider":"auth-otp-form"');
  });

  it("updates an execution requirement via GET list then PUT", async () => {
    const { repo, fetch } = makeRepo([
      jsonResponse([
        {
          id: STEP,
          displayName: "OTP Form",
          requirement: "DISABLED",
          providerId: "auth-otp-form",
        },
      ]),
      new Response(null, { status: 204 }),
    ]);
    await repo.updateExecutionRequirement(
      FlowAlias.fromString("browser-copy"),
      ExecutionId.fromString(STEP),
      "REQUIRED",
    );
    expect(fetch.requests[0]?.method).toBe("GET");
    expect(fetch.requests[1]?.method).toBe("PUT");
    expect(fetch.requests[1]?.body).toContain('"requirement":"REQUIRED"');
    expect(fetch.requests[1]?.body).toContain(`"id":"${STEP}"`);
  });

  it("raises and lowers execution priority", async () => {
    const { repo, fetch } = makeRepo([
      new Response(null, { status: 204 }),
      new Response(null, { status: 204 }),
    ]);
    await repo.raiseExecutionPriority(ExecutionId.fromString(STEP));
    await repo.lowerExecutionPriority(ExecutionId.fromString(STEP));
    expect(fetch.requests[0]?.url).toContain(
      `/authentication/executions/${STEP}/raise-priority`,
    );
    expect(fetch.requests[1]?.url).toContain(
      `/authentication/executions/${STEP}/lower-priority`,
    );
  });

  it("deletes an execution", async () => {
    const { repo, fetch } = makeRepo([new Response(null, { status: 204 })]);
    await repo.deleteExecution(ExecutionId.fromString(STEP));
    expect(fetch.requests[0]?.method).toBe("DELETE");
    expect(fetch.requests[0]?.url).toContain(
      `/authentication/executions/${STEP}`,
    );
  });

  it("lists required actions", async () => {
    const { repo } = makeRepo([
      jsonResponse([
        { alias: "VERIFY_EMAIL", name: "Verify Email", enabled: true },
      ]),
    ]);
    const actions = await repo.listRequiredActions();
    expect(actions[0]?.alias).toBe("VERIFY_EMAIL");
  });

  it("toggles a required action via GET then PUT", async () => {
    const { repo, fetch } = makeRepo([
      jsonResponse({
        alias: "VERIFY_EMAIL",
        name: "Verify Email",
        enabled: true,
      }),
      new Response(null, { status: 204 }),
    ]);
    await repo.setRequiredActionEnabled("VERIFY_EMAIL", false);
    expect(fetch.requests[0]?.method).toBe("GET");
    expect(fetch.requests[1]?.method).toBe("PUT");
    expect(fetch.requests[1]?.body).toContain('"enabled":false');
  });

  it("refuses a flow alias that would change the path", async () => {
    const { repo } = makeRepo([jsonResponse([])]);

    await expect(
      repo.listFlowExecutions(FlowAlias.fromString("..")),
    ).rejects.toThrow("cannot be used in a path");
  });
});
