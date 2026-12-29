import type {
  AuthFlow,
  AuthFlowExecution,
  AuthFlowRequirement,
  AuthenticatorProvider,
  RealmFlowBinding,
  RequiredAction,
} from "../authentication/authentication.js";
import type { FlowAlias } from "../shared/flow-alias.js";
import type { ExecutionId } from "../shared/execution-id.js";

export interface AuthenticationRepository {
  listFlows(): Promise<AuthFlow[]>;
  listFlowExecutions(flowAlias: FlowAlias): Promise<AuthFlowExecution[]>;
  listAuthenticatorProviders(): Promise<AuthenticatorProvider[]>;
  copyFlow(flowAlias: FlowAlias, newName: FlowAlias): Promise<void>;
  bindRealmFlow(binding: RealmFlowBinding, flowAlias: FlowAlias): Promise<void>;
  addExecution(flowAlias: FlowAlias, providerId: string): Promise<void>;
  updateExecutionRequirement(
    flowAlias: FlowAlias,
    executionId: ExecutionId,
    requirement: AuthFlowRequirement,
  ): Promise<void>;
  raiseExecutionPriority(executionId: ExecutionId): Promise<void>;
  lowerExecutionPriority(executionId: ExecutionId): Promise<void>;
  deleteExecution(executionId: ExecutionId): Promise<void>;
  listRequiredActions(): Promise<RequiredAction[]>;
  setRequiredActionEnabled(alias: string, enabled: boolean): Promise<void>;
}
