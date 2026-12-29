import type { AuthFlowExecution } from "../../domain/authentication/authentication.js";
import type { AuthenticationRepository } from "../../domain/ports/authentication-repository.js";
import type { FlowAlias } from "../../domain/shared/flow-alias.js";

export class ListFlowExecutionsUseCase {
  constructor(private readonly authentication: AuthenticationRepository) {}

  execute(flowAlias: FlowAlias): Promise<AuthFlowExecution[]> {
    return this.authentication.listFlowExecutions(flowAlias);
  }
}
