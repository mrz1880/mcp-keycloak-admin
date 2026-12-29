import { ensureNonBlank } from "./guards.js";

export class Password {
  private constructor(private readonly value: string) {}

  static fromString(value: string): Password {
    // Checked, but kept as typed: a trimmed password is a different password.
    ensureNonBlank(value, "Password");
    return new Password(value);
  }

  reveal(): string {
    return this.value;
  }

  /** Prevents accidental leakage through logging / serialization. */
  toString(): string {
    return "[redacted]";
  }

  toJSON(): string {
    return "[redacted]";
  }
}
