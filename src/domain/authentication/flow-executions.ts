import type { AuthFlowExecution } from "./authentication.js";
import type { ExecutionId } from "../shared/execution-id.js";

/** The steps of one flow, in the order Keycloak lists them: a step, then the ones it holds. */
export class FlowExecutions {
  private constructor(private readonly steps: readonly AuthFlowExecution[]) {}

  static of(steps: readonly AuthFlowExecution[]): FlowExecutions {
    return new FlowExecutions(steps);
  }

  find(id: ExecutionId): AuthFlowExecution | undefined {
    return this.steps.find((step) => step.id === id.toString());
  }

  /** The steps that disappear along with `parent`. */
  nestedIn(parent: AuthFlowExecution): readonly AuthFlowExecution[] {
    const following = this.steps.slice(this.steps.indexOf(parent) + 1);
    const end = following.findIndex((step) => step.level <= parent.level);
    return end === -1 ? following : following.slice(0, end);
  }
}
