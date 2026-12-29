import { describe, expect, it } from "vitest";

import { UpdateFlowExecutionUseCase } from "../../../src/application/authentication/update-flow-execution.use-case.js";
import type { Confirmer } from "../../../src/domain/ports/confirmer.js";
import {
  FORMS,
  PASSWORD,
  repositoryWithSteps,
} from "../../support/flow-executions.js";
import { FlowAlias } from "../../../src/domain/shared/flow-alias.js";
import { ExecutionId } from "../../../src/domain/shared/execution-id.js";

const accept: Confirmer = { confirm: () => Promise.resolve(true) };

const decline: Confirmer = { confirm: () => Promise.resolve(false) };

describe("UpdateFlowExecutionUseCase", () => {
  it("refuses a requirement the step does not offer", async () => {
    const repo = repositoryWithSteps();
    const result = await new UpdateFlowExecutionUseCase(repo, accept).execute({
      flowAlias: FlowAlias.fromString("my-browser"),
      executionId: ExecutionId.fromString(PASSWORD),
      requirement: "CONDITIONAL",
    });

    expect(repo.updated).toEqual([]);
    expect(result.reason).toContain("REQUIRED");
  });

  it("updates the requirement once confirmed", async () => {
    const repo = repositoryWithSteps();
    const input = {
      flowAlias: FlowAlias.fromString("my-browser"),
      executionId: ExecutionId.fromString(FORMS),
      requirement: "DISABLED",
    } as const;

    expect(
      await new UpdateFlowExecutionUseCase(repo, accept).execute(input),
    ).toEqual({ updated: true });
    expect(repo.updated).toEqual([
      { ...input, flowAlias: "my-browser", executionId: FORMS },
    ]);
  });

  it("reports a step the flow does not have", async () => {
    const result = await new UpdateFlowExecutionUseCase(
      repositoryWithSteps(),
      accept,
    ).execute({
      flowAlias: FlowAlias.fromString("my-browser"),
      executionId: ExecutionId.fromString(
        "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      ),
      requirement: "DISABLED",
    });

    expect(result.reason).toBe("Step not found in flow my-browser");
  });

  it("changes nothing and names the step when unconfirmed", async () => {
    const repo = repositoryWithSteps();
    const result = await new UpdateFlowExecutionUseCase(repo, decline).execute({
      flowAlias: FlowAlias.fromString("my-browser"),
      executionId: ExecutionId.fromString(FORMS),
      requirement: "DISABLED",
    });

    expect(repo.updated).toEqual([]);
    expect(result.reason).toContain(
      "Change step forms of flow my-browser from REQUIRED to DISABLED",
    );
  });
});
