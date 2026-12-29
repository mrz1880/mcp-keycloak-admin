import { FlowExecutions } from "../../domain/authentication/flow-executions.js";
import { DestructiveOperation } from "../../domain/policy/destructive-operation.js";
import type { AuthFlowRequirement } from "../../domain/authentication/authentication.js";
import type { AuthenticationRepository } from "../../domain/ports/authentication-repository.js";
import type { Confirmer } from "../../domain/ports/confirmer.js";
import type { FlowAlias } from "../../domain/shared/flow-alias.js";
import type { ExecutionId } from "../../domain/shared/execution-id.js";

export interface UpdateFlowExecutionInput {
  readonly flowAlias: FlowAlias;
  readonly executionId: ExecutionId;
  readonly requirement: AuthFlowRequirement;
}

export interface UpdateFlowExecutionResult {
  readonly updated: boolean;
  readonly reason?: string;
}

export class UpdateFlowExecutionUseCase {
  constructor(
    private readonly authentication: AuthenticationRepository,
    private readonly confirmer: Confirmer,
  ) {}

  async execute({
    flowAlias,
    executionId,
    requirement,
  }: UpdateFlowExecutionInput): Promise<UpdateFlowExecutionResult> {
    const step = FlowExecutions.of(
      await this.authentication.listFlowExecutions(flowAlias),
    ).find(executionId);
    if (step === undefined) {
      return {
        updated: false,
        reason: `Step not found in flow ${flowAlias.toString()}`,
      };
    }
    const choices = step.requirementChoices ?? [];
    if (!choices.includes(requirement)) {
      return {
        updated: false,
        reason: `This step only accepts: ${choices.join(", ")}`,
      };
    }
    const operation = DestructiveOperation.of(
      `Change step ${step.displayName} of flow ${flowAlias.toString()} from ${step.requirement} to ${requirement}`,
      "Applies at once to every login that uses this flow. It can lock users " +
        "and admins out, or remove a check such as the one-time code.",
    );
    if (!(await this.confirmer.confirm(operation))) {
      return { updated: false, reason: operation.refusalReason() };
    }
    await this.authentication.updateExecutionRequirement(
      flowAlias,
      executionId,
      requirement,
    );
    return { updated: true };
  }
}
