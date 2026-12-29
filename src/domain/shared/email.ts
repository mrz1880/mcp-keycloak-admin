const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class Email {
  private constructor(private readonly value: string) {}

  static fromString(value: string): Email {
    const trimmed = value.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(trimmed)) {
      throw new Error(`Invalid email address: ${value}`);
    }
    return new Email(trimmed);
  }

  /**
   * Reads back an address Keycloak already holds. Its rules are wider than
   * ours (`x@localhost` is valid there), and one such user must not make a
   * whole listing fail.
   */
  static fromStored(value: string): Email {
    return new Email(value.trim().toLowerCase());
  }

  toString(): string {
    return this.value;
  }

  equals(other: Email): boolean {
    return this.value === other.value;
  }
}
