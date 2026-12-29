import { FlowExecutions } from "../../domain/authentication/flow-executions.js";
import { DestructiveOperation } from "../../domain/policy/destructive-operation.js";
import type { AuthenticationRepository } from "../../domain/ports/authentication-repository.js";
import type { Confirmer } from "../../domain/ports/confirmer.js";
import type { FlowAlias } from "../../domain/shared/flow-alias.js";
import type { ExecutionId } from "../../domain/shared/execution-id.js";

export interface DeleteFlowExecutionInput {
  readonly flowAlias: FlowAlias;
  readonly executionId: ExecutionId;
}

export interface DeleteFlowExecutionResult {
  readonly deleted: boolean;
  readonly reason?: string;
}

export class DeleteFlowExecutionUseCase {
  constructor(
    private readonly authentication: AuthenticationRepository,
    private readonly confirmer: Confirmer,
  ) {}

  async execute({
    flowAlias,
    executionId,
  }: DeleteFlowExecutionInput): Promise<DeleteFlowExecutionResult> {
    const steps = FlowExecutions.of(
      await this.authentication.listFlowExecutions(flowAlias),
    );
    const step = steps.find(executionId);
    if (step === undefined) {
      return {
        deleted: false,
        reason: `Step not found in flow ${flowAlias.toString()}`,
      };
    }
    const nested = steps.nestedIn(step).map((child) => child.displayName);
    const nestedSummary =
      nested.length === 0
        ? ""
        : ` and the steps it holds: ${nested.join(", ")}`;
    const operation = DestructiveOperation.of(
      `Delete step ${step.displayName} of flow ${flowAlias.toString()}${nestedSummary}`,
      "Removing a step can break login for every client using that flow. " +
        "This is irreversible without recreating the step.",
    );
    if (!(await this.confirmer.confirm(operation))) {
      return { deleted: false, reason: operation.refusalReason() };
    }
    await this.authentication.deleteExecution(executionId);
    return { deleted: true };
  }
}
