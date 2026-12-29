import { ensureUuid } from "./guards.js";

/** Identifies one step of an authentication flow. */
export class ExecutionId {
  private constructor(private readonly value: string) {}

  static fromString(value: string): ExecutionId {
    return new ExecutionId(ensureUuid(value, "ExecutionId"));
  }

  toString(): string {
    return this.value;
  }

  equals(other: ExecutionId): boolean {
    return this.value === other.value;
  }
}
