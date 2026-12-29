import type { AuthenticationRepository } from "../../domain/ports/authentication-repository.js";
import type { ExecutionId } from "../../domain/shared/execution-id.js";

export class LowerFlowExecutionPriorityUseCase {
  constructor(private readonly authentication: AuthenticationRepository) {}

  execute(executionId: ExecutionId): Promise<void> {
    return this.authentication.lowerExecutionPriority(executionId);
  }
}
