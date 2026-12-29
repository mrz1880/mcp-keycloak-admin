import type { AuthFlowExecution } from "../../src/domain/authentication/authentication.js";
import { InMemoryAuthenticationRepository } from "./in-memory-authentication-repository.js";

export const COOKIE = "88888888-8888-4888-8888-888888888888";
export const FORMS = "66666666-6666-4666-8666-666666666666";
export const PASSWORD = "77777777-7777-4777-8777-777777777777";
export const OTP = "99999999-9999-4999-8999-999999999999";
export const KERBEROS = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function step(
  id: string,
  displayName: string,
  level: number,
  requirementChoices: string[],
): AuthFlowExecution {
  return {
    id,
    displayName,
    level,
    requirementChoices,
    requirement: "REQUIRED",
    index: 0,
    providerId: "",
    authenticationFlow: false,
    configurable: false,
  };
}

/** A flow in the order Keycloak lists it: "forms" holds the two steps below. */
export function repositoryWithSteps(): InMemoryAuthenticationRepository {
  const choices = ["REQUIRED", "ALTERNATIVE", "DISABLED"];
  return new InMemoryAuthenticationRepository(
    [],
    [],
    new Map([
      [
        "my-browser",
        [
          step(COOKIE, "Cookie", 0, choices),
          step(FORMS, "forms", 0, choices),
          step(PASSWORD, "Username Password Form", 1, ["REQUIRED"]),
          step(OTP, "OTP Form", 2, choices),
          step(KERBEROS, "Kerberos", 0, choices),
        ],
      ],
    ]),
  );
}
