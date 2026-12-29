import { describe, expect, it } from "vitest";

import { DeleteFlowExecutionUseCase } from "../../../src/application/authentication/delete-flow-execution.use-case.js";
import type { Confirmer } from "../../../src/domain/ports/confirmer.js";
import {
  COOKIE,
  FORMS,
  repositoryWithSteps,
} from "../../support/flow-executions.js";
import { FlowAlias } from "../../../src/domain/shared/flow-alias.js";
import { ExecutionId } from "../../../src/domain/shared/execution-id.js";

const accept: Confirmer = { confirm: () => Promise.resolve(true) };
const decline: Confirmer = { confirm: () => Promise.resolve(false) };

describe("DeleteFlowExecutionUseCase", () => {
  it("names the step and every step nested in it when unconfirmed", async () => {
    const repo = repositoryWithSteps();
    const result = await new DeleteFlowExecutionUseCase(repo, decline).execute({
      flowAlias: FlowAlias.fromString("my-browser"),
      executionId: ExecutionId.fromString(FORMS),
    });

    expect(result.reason).toContain(
      "Delete step forms of flow my-browser and the steps it holds: Username Password Form, OTP Form",
    );
  });

  it("deletes a step once confirmed", async () => {
    const repo = repositoryWithSteps();

    expect(
      await new DeleteFlowExecutionUseCase(repo, accept).execute({
        flowAlias: FlowAlias.fromString("my-browser"),
        executionId: ExecutionId.fromString(COOKIE),
      }),
    ).toEqual({ deleted: true });
    expect(repo.deletedExecutions).toEqual([COOKIE]);
  });

  it("deletes nothing when unconfirmed or unknown", async () => {
    const repo = repositoryWithSteps();
    const deletion = {
      flowAlias: FlowAlias.fromString("my-browser"),
      executionId: ExecutionId.fromString(FORMS),
    };
    await new DeleteFlowExecutionUseCase(repo, decline).execute(deletion);
    const unknown = await new DeleteFlowExecutionUseCase(repo, accept).execute({
      ...deletion,
      flowAlias: FlowAlias.fromString("other"),
    });

    expect(unknown.reason).toBe("Step not found in flow other");
    expect(repo.deletedExecutions).toEqual([]);
  });
});
