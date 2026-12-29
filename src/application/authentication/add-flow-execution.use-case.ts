import type { AuthenticationRepository } from "../../domain/ports/authentication-repository.js";
import type { FlowAlias } from "../../domain/shared/flow-alias.js";

export class AddFlowExecutionUseCase {
  constructor(private readonly authentication: AuthenticationRepository) {}

  execute(input: { flowAlias: FlowAlias; providerId: string }): Promise<void> {
    return this.authentication.addExecution(input.flowAlias, input.providerId);
  }
}
