import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { AppConfig } from "./config/config.js";
import { RealmAccessPolicy } from "./domain/policy/realm-access-policy.js";
import { ToolAccessPolicy } from "./domain/policy/tool-access-policy.js";
import type { TokenProvider } from "./domain/ports/token-provider.js";
import { RealmName } from "./domain/shared/realm-name.js";
import { createClientCredentialsProvider } from "./infrastructure/auth/client-credentials-provider.js";
import { createPasswordProvider } from "./infrastructure/auth/password-provider.js";
import { systemClock } from "./infrastructure/auth/system-clock.js";
import type { FetchFn } from "./infrastructure/auth/token-endpoint.js";
import { KeycloakAdminClient } from "./infrastructure/keycloak/admin-client.js";
import { KeycloakClientRepository } from "./infrastructure/keycloak/client-repository.js";
import { KeycloakAuthenticationRepository } from "./infrastructure/keycloak/authentication-repository.js";
import { KeycloakAuthorizationRepository } from "./infrastructure/keycloak/authorization-repository.js";
import { KeycloakClientScopeRepository } from "./infrastructure/keycloak/client-scope-repository.js";
import { KeycloakEventLog } from "./infrastructure/keycloak/event-log.js";
import { KeycloakFederationRepository } from "./infrastructure/keycloak/federation-repository.js";
import { KeycloakGroupRepository } from "./infrastructure/keycloak/group-repository.js";
import { KeycloakIdentityProviderRepository } from "./infrastructure/keycloak/identity-provider-repository.js";
import { KeycloakRealmInfo } from "./infrastructure/keycloak/realm-info.js";
import { KeycloakRoleRepository } from "./infrastructure/keycloak/role-repository.js";
import { KeycloakUserRepository } from "./infrastructure/keycloak/user-repository.js";
import { buildAuthTools } from "./infrastructure/mcp/auth-tools.js";
import { buildAuthzTools } from "./infrastructure/mcp/authz-tools.js";
import { buildClientScopeTools } from "./infrastructure/mcp/client-scope-tools.js";
import { buildClientTools } from "./infrastructure/mcp/client-tools.js";
import { McpConfirmerFactory } from "./infrastructure/mcp/confirmation/confirmer-factory.js";
import { buildEventRealmTools } from "./infrastructure/mcp/event-realm-tools.js";
import { buildFederationTools } from "./infrastructure/mcp/federation-tools.js";
import { buildGroupTools } from "./infrastructure/mcp/group-tools.js";
import { buildIdpTools } from "./infrastructure/mcp/idp-tools.js";
import { buildRoleTools } from "./infrastructure/mcp/role-tools.js";
import {
  filterTools,
  registerTools,
} from "./infrastructure/mcp/tool-registry.js";
import { buildUserTools } from "./infrastructure/mcp/user-tools.js";

const httpFetch: FetchFn = (url, init) => fetch(url, init);

function createTokenProvider(config: AppConfig): TokenProvider {
  if (config.auth.mode === "service_account") {
    return createClientCredentialsProvider(
      {
        baseUrl: config.baseUrl,
        realm: config.realm,
        clientId: config.auth.clientId,
        clientSecret: config.auth.clientSecret,
      },
      httpFetch,
      systemClock,
    );
  }
  return createPasswordProvider(
    {
      baseUrl: config.baseUrl,
      realm: config.auth.adminRealm,
      username: config.auth.username,
      password: config.auth.password,
    },
    httpFetch,
    systemClock,
  );
}

export function createServer(config: AppConfig): McpServer {
  RealmAccessPolicy.of(
    config.allowedRealms.map((realm) => RealmName.fromString(realm)),
  ).assertAllowed(RealmName.fromString(config.realm));

  const server = new McpServer({
    name: "mcp-keycloak-admin",
    version: "0.0.0",
  });

  const tokens = createTokenProvider(config);
  const client = new KeycloakAdminClient(
    { baseUrl: config.baseUrl, realm: config.realm },
    tokens,
    httpFetch,
  );
  const userRepository = new KeycloakUserRepository(client);
  const roleRepository = new KeycloakRoleRepository(client);
  const clientRepository = new KeycloakClientRepository(client);
  const clientScopeRepository = new KeycloakClientScopeRepository(client);
  const groupRepository = new KeycloakGroupRepository(client);
  const eventLog = new KeycloakEventLog(client);
  const realmInfo = new KeycloakRealmInfo(client);
  const identityProviderRepository = new KeycloakIdentityProviderRepository(
    client,
  );
  const federationRepository = new KeycloakFederationRepository(client);
  const authenticationRepository = new KeycloakAuthenticationRepository(client);
  const authorizationRepository = new KeycloakAuthorizationRepository(client);
  const confirmers = new McpConfirmerFactory(server);

  const accessPolicy = ToolAccessPolicy.of(config.readOnly);
  const tools = filterTools(
    [
      ...buildUserTools({ userRepository, confirmers }),
      ...buildRoleTools({
        userRepository,
        roleRepository,
        clientRepository,
        confirmers,
      }),
      ...buildClientTools({ clientRepository, confirmers, accessPolicy }),
      ...buildClientScopeTools({
        clientRepository,
        clientScopeRepository,
        confirmers,
      }),
      ...buildGroupTools({
        userRepository,
        groupRepository,
        roleRepository,
        confirmers,
      }),
      ...buildIdpTools({ identityProviderRepository, confirmers }),
      ...buildFederationTools({ federationRepository }),
      ...buildAuthTools({ authenticationRepository, confirmers }),
      ...buildAuthzTools({ clientRepository, authorizationRepository }),
      ...buildEventRealmTools({ eventLog, realmInfo }),
    ],
    accessPolicy,
  );
  registerTools(server, tools);

  return server;
}
