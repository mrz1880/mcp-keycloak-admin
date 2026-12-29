import { AccessToken } from "../shared/access-token.js";

export interface TokenProvider {
  getToken(): Promise<AccessToken>;
  /** Never hand out this token again: Keycloak has rejected it. */
  discard(rejected: AccessToken): void;
}
