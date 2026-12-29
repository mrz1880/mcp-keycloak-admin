# Security model

This server administers Keycloak, so it is deliberately conservative.

## Layers of protection

1. **Least-privilege credentials.** In `service_account` mode the server uses a
   dedicated confidential client whose service account holds only the
   `realm-management` roles it needs (see
   [setup-keycloak.md](setup-keycloak.md)). It never needs the master admin
   password.

2. **`READ_ONLY` mode.** When `READ_ONLY=true`, write and destructive tools are
   **not registered at all** — they are invisible to the client, not merely
   refused. Revealing a client secret is refused too, since that secret could be
   used to write. Any value other than `true` or `false` stops the server.

3. **`ALLOWED_REALMS` allow-list.** The target realm is checked at startup; a
   realm outside a non-empty allow-list makes the server refuse to start. Names
   placed in an admin path are encoded and cannot climb out of it.

4. **Per-operation confirmation.** Every destructive tool computes a concrete,
   named impact description and requires explicit confirmation before acting:
   - native MCP **elicitation** where supported;
   - an explicit `confirm: true` parameter as a fallback. Without confirmation,
     nothing is mutated and the impact is returned.

5. **Wrong-target guards.** For example, deleting a user requires the supplied
   username to match the user the id resolves to.

## Secret handling

- The server's own credentials are read only from environment variables, never
  accepted as tool arguments. Two tools do take a secret meant for Keycloak:
  `keycloak_user_reset_password` (the new password) and `keycloak_idp_create`
  (the provider's `clientSecret`).
- The `Password` and `ClientSecret` value objects never expose their value
  through `toString()` / JSON serialization; revealing requires an explicit
  call.
- A `KEYCLOAK_BASE_URL` in plain `http://` to another machine sends credentials
  and tokens in clear: the server starts, and warns on stderr.
- Access tokens and sensitive request bodies are kept out of logs.

## Keep your credentials out of version control

Your MCP client configuration carries Keycloak credentials in its `env` block
(`KC_CLIENT_SECRET`, `KC_ADMIN_PASSWORD`, …). **Never commit it.** Keep these
files out of git and prefer environment variables or a secrets manager:

- `.env`, `.env.*.local`
- `.mcp.json` (project MCP config), `.cursor/mcp.json`, `.vscode/mcp.json`
- your MCP client's global config (e.g. `claude_desktop_config.json`)

This repository's `.gitignore` already excludes those paths so a stray local
config can't be committed by accident.

## Reporting a vulnerability

Please open a private security advisory or contact the maintainers rather than
filing a public issue.
