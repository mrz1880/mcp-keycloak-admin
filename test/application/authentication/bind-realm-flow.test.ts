import { describe, expect, it } from "vitest";

import { BindRealmFlowUseCase } from "../../../src/application/authentication/bind-realm-flow.use-case.js";
import type { Confirmer } from "../../../src/domain/ports/confirmer.js";
import { InMemoryAuthenticationRepository } from "../../support/in-memory-authentication-repository.js";
import { FlowAlias } from "../../../src/domain/shared/flow-alias.js";

const accept: Confirmer = { confirm: () => Promise.resolve(true) };

const decline: Confirmer = { confirm: () => Promise.resolve(false) };

function repository(): InMemoryAuthenticationRepository {
  return new InMemoryAuthenticationRepository([
    { id: "1", alias: "my-browser", builtIn: false, providerId: "basic-flow" },
    { id: "2", alias: "clients", builtIn: true, providerId: "client-flow" },
  ]);
}

describe("BindRealmFlowUseCase", () => {
  it("refuses a flow the realm does not list", async () => {
    const repo = repository();
    const result = await new BindRealmFlowUseCase(repo, accept).execute({
      binding: "browserFlow",
      flowAlias: FlowAlias.fromString("my-browser forms"),
    });

    expect(repo.bound).toEqual([]);
    expect(result.reason).toContain("top-level");
  });

  it("binds a listed flow once confirmed", async () => {
    const repo = repository();
    const input = {
      binding: "browserFlow",
      flowAlias: FlowAlias.fromString("my-browser"),
    } as const;

    expect(await new BindRealmFlowUseCase(repo, accept).execute(input)).toEqual(
      { bound: true },
    );
    expect(repo.bound).toEqual([{ ...input, flowAlias: "my-browser" }]);
  });

  it("refuses a flow of a kind the slot cannot run", async () => {
    const repo = repository();
    const result = await new BindRealmFlowUseCase(repo, accept).execute({
      binding: "browserFlow",
      flowAlias: FlowAlias.fromString("clients"),
    });

    expect(repo.bound).toEqual([]);
    expect(result.reason).toContain("client-flow");
  });

  it("changes nothing and states the impact when unconfirmed", async () => {
    const repo = repository();
    const result = await new BindRealmFlowUseCase(repo, decline).execute({
      binding: "browserFlow",
      flowAlias: FlowAlias.fromString("my-browser"),
    });

    expect(repo.bound).toEqual([]);
    expect(result.reason).toContain("Bind browserFlow to flow my-browser");
  });
});
