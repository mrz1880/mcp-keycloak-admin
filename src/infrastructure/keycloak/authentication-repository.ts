import type {
  AuthFlow,
  AuthFlowExecution,
  AuthFlowRequirement,
  AuthenticatorProvider,
  RealmFlowBinding,
  RequiredAction,
} from "../../domain/authentication/authentication.js";
import type { AuthenticationRepository } from "../../domain/ports/authentication-repository.js";
import type { KeycloakAdminClient } from "./admin-client.js";
import { pathSegment } from "./path-segment.js";
import type { FlowAlias } from "../../domain/shared/flow-alias.js";
import type { ExecutionId } from "../../domain/shared/execution-id.js";

interface KeycloakFlow {
  readonly id?: string;
  readonly alias?: string;
  readonly builtIn?: boolean;
  readonly providerId?: string;
  readonly description?: string;
  readonly topLevel?: boolean;
}

interface KeycloakFlowExecution {
  readonly id?: string;
  readonly displayName?: string;
  readonly requirement?: string;
  readonly index?: number;
  readonly level?: number;
  readonly providerId?: string;
  readonly authenticationFlow?: boolean;
  readonly configurable?: boolean;
  readonly flowId?: string;
  readonly requirementChoices?: string[];
}

interface KeycloakAuthenticatorProvider {
  readonly id?: string;
  readonly displayName?: string;
  readonly description?: string;
}

interface KeycloakRequiredAction {
  readonly alias?: string;
  readonly name?: string;
  readonly enabled?: boolean;
  readonly defaultAction?: boolean;
}

export class KeycloakAuthenticationRepository implements AuthenticationRepository {
  constructor(private readonly client: KeycloakAdminClient) {}

  async listFlows(): Promise<AuthFlow[]> {
    const raw = await this.client.getJson<KeycloakFlow[]>(
      "/authentication/flows",
    );
    return raw.map((flow) => ({
      id: flow.id ?? "",
      alias: flow.alias ?? "",
      builtIn: flow.builtIn ?? false,
      providerId: flow.providerId ?? "",
      ...(flow.description !== undefined
        ? { description: flow.description }
        : {}),
      ...(flow.topLevel !== undefined ? { topLevel: flow.topLevel } : {}),
    }));
  }

  async listFlowExecutions(flowAlias: FlowAlias): Promise<AuthFlowExecution[]> {
    const raw = await this.client.getJson<KeycloakFlowExecution[]>(
      `/authentication/flows/${pathSegment(flowAlias.toString())}/executions`,
    );
    return raw.map((execution) => this.mapExecution(execution));
  }

  async listAuthenticatorProviders(): Promise<AuthenticatorProvider[]> {
    const raw = await this.client.getJson<KeycloakAuthenticatorProvider[]>(
      "/authentication/authenticator-providers",
    );
    return raw.map((provider) => ({
      id: provider.id ?? "",
      displayName: provider.displayName ?? "",
      description: provider.description ?? "",
    }));
  }

  async copyFlow(flowAlias: FlowAlias, newName: FlowAlias): Promise<void> {
    await this.client.post(
      `/authentication/flows/${pathSegment(flowAlias.toString())}/copy`,
      { newName: newName.toString() },
    );
  }

  async bindRealmFlow(
    binding: RealmFlowBinding,
    flowAlias: FlowAlias,
  ): Promise<void> {
    // Keycloak keeps the realm fields a PUT omits. Sending them all back would
    // undo any change made since they were read.
    await this.client.put("", { [binding]: flowAlias.toString() });
  }

  async addExecution(flowAlias: FlowAlias, providerId: string): Promise<void> {
    await this.client.post(
      `/authentication/flows/${pathSegment(flowAlias.toString())}/executions/execution`,
      { provider: providerId },
    );
  }

  async updateExecutionRequirement(
    flowAlias: FlowAlias,
    executionId: ExecutionId,
    requirement: AuthFlowRequirement,
  ): Promise<void> {
    const executions = await this.client.getJson<KeycloakFlowExecution[]>(
      `/authentication/flows/${pathSegment(flowAlias.toString())}/executions`,
    );
    const current = executions.find(
      (execution) => execution.id === executionId.toString(),
    );
    if (current === undefined) {
      throw new Error(
        `Authentication execution "${executionId.toString()}" was not found in flow "${flowAlias.toString()}"`,
      );
    }
    await this.client.put(
      `/authentication/flows/${pathSegment(flowAlias.toString())}/executions`,
      { ...current, requirement },
    );
  }

  async raiseExecutionPriority(executionId: ExecutionId): Promise<void> {
    await this.client.post(
      `/authentication/executions/${executionId.toString()}/raise-priority`,
    );
  }

  async lowerExecutionPriority(executionId: ExecutionId): Promise<void> {
    await this.client.post(
      `/authentication/executions/${executionId.toString()}/lower-priority`,
    );
  }

  async deleteExecution(executionId: ExecutionId): Promise<void> {
    await this.client.delete(
      `/authentication/executions/${executionId.toString()}`,
    );
  }

  async listRequiredActions(): Promise<RequiredAction[]> {
    const raw = await this.client.getJson<KeycloakRequiredAction[]>(
      "/authentication/required-actions",
    );
    return raw.map((action) => ({
      alias: action.alias ?? "",
      name: action.name ?? "",
      enabled: action.enabled ?? false,
      defaultAction: action.defaultAction ?? false,
    }));
  }

  async setRequiredActionEnabled(
    alias: string,
    enabled: boolean,
  ): Promise<void> {
    const current = await this.client.getJson<Record<string, unknown>>(
      `/authentication/required-actions/${pathSegment(alias)}`,
    );
    await this.client.put(
      `/authentication/required-actions/${pathSegment(alias)}`,
      { ...current, enabled },
    );
  }

  private mapExecution(execution: KeycloakFlowExecution): AuthFlowExecution {
    return {
      id: execution.id ?? "",
      displayName: execution.displayName ?? "",
      requirement: execution.requirement ?? "",
      index: execution.index ?? 0,
      level: execution.level ?? 0,
      providerId: execution.providerId ?? "",
      authenticationFlow: execution.authenticationFlow ?? false,
      configurable: execution.configurable ?? false,
      ...(execution.flowId !== undefined ? { flowId: execution.flowId } : {}),
      ...(execution.requirementChoices !== undefined
        ? { requirementChoices: execution.requirementChoices }
        : {}),
    };
  }
}
