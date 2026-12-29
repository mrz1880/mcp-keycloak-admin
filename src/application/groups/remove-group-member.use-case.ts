import { DestructiveOperation } from "../../domain/policy/destructive-operation.js";
import type { Confirmer } from "../../domain/ports/confirmer.js";
import type { GroupRepository } from "../../domain/ports/group-repository.js";
import type { UserRepository } from "../../domain/ports/user-repository.js";
import type { GroupId } from "../../domain/shared/group-id.js";
import type { UserId } from "../../domain/shared/user-id.js";

export interface RemoveGroupMemberInput {
  readonly groupId: GroupId;
  readonly userId: UserId;
}

export interface RemoveGroupMemberResult {
  readonly removed: boolean;
  readonly reason?: string;
}

export class RemoveGroupMemberUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly groups: GroupRepository,
    private readonly confirmer: Confirmer,
  ) {}

  async execute(
    input: RemoveGroupMemberInput,
  ): Promise<RemoveGroupMemberResult> {
    const user = await this.users.findById(input.userId);
    if (user === null) {
      return { removed: false, reason: "User not found" };
    }
    const group = await this.groups.findById(input.groupId);
    if (group === null) {
      return { removed: false, reason: "Group not found" };
    }
    const operation = DestructiveOperation.of(
      `Remove user ${user.username.toString()} from group ${group.path}`,
      "The user loses every role and permission granted through this group.",
    );
    if (!(await this.confirmer.confirm(operation))) {
      return { removed: false, reason: operation.refusalReason() };
    }
    await this.groups.removeMember(input.groupId, input.userId);
    return { removed: true };
  }
}
