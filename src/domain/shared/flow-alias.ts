import { ensureNonBlank } from "./guards.js";

/** The name that identifies an authentication flow within its realm. */
export class FlowAlias {
  private constructor(private readonly value: string) {}

  static fromString(value: string): FlowAlias {
    return new FlowAlias(ensureNonBlank(value, "FlowAlias"));
  }

  toString(): string {
    return this.value;
  }

  equals(other: FlowAlias): boolean {
    return this.value === other.value;
  }
}
