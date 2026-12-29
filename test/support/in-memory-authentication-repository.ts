import type {
  AuthFlow,
  AuthFlowExecution,
  AuthFlowRequirement,
  AuthenticatorProvider,
  RealmFlowBinding,
  RequiredAction,
} from "../../src/domain/authentication/authentication.js";
import type { AuthenticationRepository } from "../../src/domain/ports/authentication-repository.js";
import type { FlowAlias } from "../../src/domain/shared/flow-alias.js";
import type { ExecutionId } from "../../src/domain/shared/execution-id.js";

export class InMemoryAuthenticationRepository implements AuthenticationRepository {
  readonly toggled: { alias: string; enabled: boolean }[] = [];
  readonly copied: { flowAlias: string; newName: string }[] = [];
  readonly bound: { binding: RealmFlowBinding; flowAlias: string }[] = [];
  readonly added: { flowAlias: string; providerId: string }[] = [];
  readonly updated: {
    flowAlias: string;
    executionId: string;
    requirement: AuthFlowRequirement;
  }[] = [];
  readonly raised: string[] = [];
  readonly lowered: string[] = [];
  readonly deletedExecutions: string[] = [];
  private readonly flows: AuthFlow[];
  private readonly actions: RequiredAction[];
  private readonly executions: Map<string, AuthFlowExecution[]>;
  private readonly providers: AuthenticatorProvider[];

  constructor(
    flows: AuthFlow[] = [],
    actions: RequiredAction[] = [],
    executions: Map<string, AuthFlowExecution[]> = new Map(),
    providers: AuthenticatorProvider[] = [],
  ) {
    this.flows = flows;
    this.actions = actions;
    this.executions = executions;
    this.providers = providers;
  }

  listFlows(): Promise<AuthFlow[]> {
    return Promise.resolve(this.flows);
  }

  listFlowExecutions(flowAlias: FlowAlias): Promise<AuthFlowExecution[]> {
    return Promise.resolve(this.executions.get(flowAlias.toString()) ?? []);
  }

  listAuthenticatorProviders(): Promise<AuthenticatorProvider[]> {
    return Promise.resolve(this.providers);
  }

  copyFlow(flowAlias: FlowAlias, newName: FlowAlias): Promise<void> {
    this.copied.push({
      flowAlias: flowAlias.toString(),
      newName: newName.toString(),
    });
    this.flows.push({
      id: "copied",
      alias: newName.toString(),
      builtIn: false,
      providerId: "basic-flow",
    });
    return Promise.resolve();
  }

  bindRealmFlow(
    binding: RealmFlowBinding,
    flowAlias: FlowAlias,
  ): Promise<void> {
    this.bound.push({ binding, flowAlias: flowAlias.toString() });
    return Promise.resolve();
  }

  addExecution(flowAlias: FlowAlias, providerId: string): Promise<void> {
    this.added.push({ flowAlias: flowAlias.toString(), providerId });
    const list = this.executions.get(flowAlias.toString()) ?? [];
    list.push({
      id: `exec-${String(list.length)}`,
      displayName: providerId,
      requirement: "DISABLED",
      index: list.length,
      level: 0,
      providerId,
      authenticationFlow: false,
      configurable: false,
    });
    this.executions.set(flowAlias.toString(), list);
    return Promise.resolve();
  }

  updateExecutionRequirement(
    flowAlias: FlowAlias,
    executionId: ExecutionId,
    requirement: AuthFlowRequirement,
  ): Promise<void> {
    this.updated.push({
      flowAlias: flowAlias.toString(),
      executionId: executionId.toString(),
      requirement,
    });
    const list = this.executions.get(flowAlias.toString()) ?? [];
    this.executions.set(
      flowAlias.toString(),
      list.map((execution) =>
        execution.id === executionId.toString()
          ? { ...execution, requirement }
          : execution,
      ),
    );
    return Promise.resolve();
  }

  raiseExecutionPriority(executionId: ExecutionId): Promise<void> {
    this.raised.push(executionId.toString());
    return Promise.resolve();
  }

  lowerExecutionPriority(executionId: ExecutionId): Promise<void> {
    this.lowered.push(executionId.toString());
    return Promise.resolve();
  }

  deleteExecution(executionId: ExecutionId): Promise<void> {
    this.deletedExecutions.push(executionId.toString());
    return Promise.resolve();
  }

  listRequiredActions(): Promise<RequiredAction[]> {
    return Promise.resolve(this.actions);
  }

  setRequiredActionEnabled(alias: string, enabled: boolean): Promise<void> {
    this.toggled.push({ alias, enabled });
    return Promise.resolve();
  }
}
