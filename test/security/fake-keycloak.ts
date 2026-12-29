import { createServer as createHttpServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import type { AppConfig } from "../../src/config/config.js";
import { createServer } from "../../src/server.js";

interface StoredUser {
  readonly id: string;
  readonly username: string;
  readonly email: string;
  readonly enabled: boolean;
}

interface StoredClient {
  readonly id: string;
  readonly clientId: string;
  readonly name: string;
}

const FLOWS = [
  { id: "f1", alias: "my-browser", builtIn: false, providerId: "basic-flow" },
];

/** The "forms" step holds the password step, as in Keycloak's browser flow. */
const EXECUTIONS = [
  {
    id: "66666666-6666-4666-8666-666666666666",
    displayName: "forms",
    requirement: "ALTERNATIVE",
    requirementChoices: ["REQUIRED", "ALTERNATIVE", "DISABLED"],
    level: 0,
    authenticationFlow: true,
  },
  {
    id: "77777777-7777-4777-8777-777777777777",
    displayName: "Username Password Form",
    requirement: "REQUIRED",
    requirementChoices: ["REQUIRED"],
    level: 1,
    providerId: "auth-username-password-form",
  },
];

const SCOPE_ID = "55555555-5555-4555-8555-555555555555";

export interface StoredRealm {
  readonly users: StoredUser[];
  readonly clients: StoredClient[];
  readonly idps: { readonly alias: string; readonly providerId: string }[];
}

/**
 * Stands in for Keycloak on the loopback interface. It routes on the path that
 * really arrives over HTTP, so a URL rewritten by `fetch` lands where it would
 * on a real server. The caller is a master-realm admin, as in `password` mode.
 */
export class FakeKeycloak {
  readonly passwordResets: string[] = [];
  readonly logouts: string[] = [];
  private readonly http: Server;

  constructor(readonly realms: Map<string, StoredRealm>) {
    this.http = createHttpServer((request, response) => {
      const path = new URL(request.url ?? "/", "http://localhost").pathname;
      const { status, body } = path.endsWith("/openid-connect/token")
        ? { status: 200, body: { access_token: "test", expires_in: 300 } }
        : this.route(request.method ?? "GET", path);
      request.resume();
      response.writeHead(status, { "content-type": "application/json" });
      response.end(body === undefined ? undefined : JSON.stringify(body));
    });
  }

  async start(): Promise<string> {
    await new Promise<void>((resolve) => {
      this.http.listen(0, "127.0.0.1", resolve);
    });
    const { port } = this.http.address() as AddressInfo;
    return `http://127.0.0.1:${String(port)}`;
  }

  async stop(): Promise<void> {
    this.http.closeAllConnections();
    await new Promise<void>((resolve) => {
      this.http.close(() => {
        resolve();
      });
    });
  }

  private route(
    method: string,
    path: string,
  ): { status: number; body?: unknown } {
    const notFound = { status: 404, body: { error: "not found" } };
    const [root, realms, realmName, kind, id, action] = path
      .split("/")
      .filter((segment) => segment !== "")
      .map(decodeURIComponent);
    const realm = this.realms.get(realmName ?? "");
    if (root !== "admin" || realms !== "realms" || realm === undefined) {
      return notFound;
    }
    if (kind === undefined && method === "DELETE") {
      this.realms.delete(realmName ?? "");
      return { status: 204 };
    }
    if (kind === "clients" && id === undefined) {
      return { status: 200, body: realm.clients };
    }
    if (kind === "roles" || (kind === "clients" && action === "roles")) {
      return { status: 200, body: { id: "r1", name: "auditor" } };
    }
    if (kind === "clients" && action === "client-secret") {
      return { status: 200, body: { value: "stored-test-value" } };
    }
    if (kind === "authentication" && id === "flows") {
      return { status: 200, body: action === undefined ? FLOWS : EXECUTIONS };
    }
    if (kind === undefined) {
      return { status: 200, body: {} };
    }
    if (kind === "client-scopes") {
      return { status: 200, body: [{ id: SCOPE_ID, name: "profile" }] };
    }
    if (kind === "groups" && action === "members") {
      return { status: 200, body: realm.users };
    }
    if (kind === "groups") {
      return { status: 200, body: { id, name: "staff", path: "/staff" } };
    }
    if (kind === "identity-provider" && id === "instances") {
      const idp = realm.idps.find((candidate) => candidate.alias === action);
      return idp === undefined ? notFound : { status: 200, body: idp };
    }
    if (kind !== "users") {
      return notFound;
    }
    if (id === undefined) {
      return { status: 200, body: realm.users };
    }
    const index = realm.users.findIndex((user) => user.id === id);
    if (index === -1) {
      return notFound;
    }
    if (action === "sessions") {
      return { status: 200, body: [{ id: "s1" }, { id: "s2" }] };
    }
    if (action === "reset-password") {
      this.passwordResets.push(id);
      return { status: 204 };
    }
    if (action === "logout") {
      this.logouts.push(id);
      return { status: 204 };
    }
    if (method === "DELETE") {
      realm.users.splice(index, 1);
      return { status: 204 };
    }
    return { status: 200, body: realm.users[index] };
  }
}

/** Calls a tool the way an MCP client does, through the registered server. */
export async function callTool(
  config: AppConfig,
  name: string,
  args: Record<string, unknown>,
): Promise<string> {
  const client = await connect(config);
  const result = await client.callTool({ name, arguments: args });
  await client.close();
  return JSON.stringify(result.content);
}

/** The names of the tools a connected MCP client can see. */
export async function visibleTools(config: AppConfig): Promise<string[]> {
  const client = await connect(config);
  const { tools } = await client.listTools();
  await client.close();
  return tools.map((tool) => tool.name);
}

async function connect(config: AppConfig): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "security-proofs", version: "1.0.0" });
  await createServer(config).connect(serverSide);
  await client.connect(clientSide);
  return client;
}
