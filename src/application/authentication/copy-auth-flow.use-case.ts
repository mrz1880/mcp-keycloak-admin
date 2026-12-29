import type { AuthenticationRepository } from "../../domain/ports/authentication-repository.js";
import type { FlowAlias } from "../../domain/shared/flow-alias.js";

export class CopyAuthFlowUseCase {
  constructor(private readonly authentication: AuthenticationRepository) {}

  execute(input: { flowAlias: FlowAlias; newName: FlowAlias }): Promise<void> {
    return this.authentication.copyFlow(input.flowAlias, input.newName);
  }
}
