import { DestructiveOperation } from "../../domain/policy/destructive-operation.js";
import {
  flowKindFor,
  type RealmFlowBinding,
} from "../../domain/authentication/authentication.js";
import type { AuthenticationRepository } from "../../domain/ports/authentication-repository.js";
import type { Confirmer } from "../../domain/ports/confirmer.js";
import type { FlowAlias } from "../../domain/shared/flow-alias.js";

export interface BindRealmFlowInput {
  readonly binding: RealmFlowBinding;
  readonly flowAlias: FlowAlias;
}

export interface BindRealmFlowResult {
  readonly bound: boolean;
  readonly reason?: string;
}

export class BindRealmFlowUseCase {
  constructor(
    private readonly authentication: AuthenticationRepository,
    private readonly confirmer: Confirmer,
  ) {}

  async execute({
    binding,
    flowAlias,
  }: BindRealmFlowInput): Promise<BindRealmFlowResult> {
    const flow = (await this.authentication.listFlows()).find(
      (candidate) => candidate.alias === flowAlias.toString(),
    );
    if (flow === undefined) {
      return {
        bound: false,
        reason: `No top-level flow is named "${flowAlias.toString()}"`,
      };
    }
    const expectedKind = flowKindFor(binding);
    if (flow.providerId !== expectedKind) {
      return {
        bound: false,
        reason: `${binding} needs a ${expectedKind}, and "${flowAlias.toString()}" is a ${flow.providerId}`,
      };
    }
    const operation = DestructiveOperation.of(
      `Bind ${binding} to flow ${flowAlias.toString()}`,
      "Every login of the realm that uses this slot goes through the new flow " +
        "at once. A flow with missing steps locks users and admins out, or " +
        "lets them in with fewer checks.",
    );
    if (!(await this.confirmer.confirm(operation))) {
      return { bound: false, reason: operation.refusalReason() };
    }
    await this.authentication.bindRealmFlow(binding, flowAlias);
    return { bound: true };
  }
}
