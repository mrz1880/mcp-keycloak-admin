# Releasing

Releases are published to npm automatically by the **Release** workflow
(`.github/workflows/release.yml`) when a `v*` tag is pushed. Provenance
attestations are generated automatically.

## How publishing is authenticated

The workflow uses npm Trusted Publishing (OIDC): short-lived credentials, no
secret to store, and no token to fall back on. It relies on the trusted
publisher configured on npm (package → _Settings → Trusted publishing → GitHub
Actions_, repository `mrz1880/mcp-keycloak-admin`, workflow `release.yml`).

Only repository admins can create, move or delete a `v*` tag (GitHub ruleset
"Release tags").

## Cutting a release

1. Make sure `main` is green:

   ```bash
   npm run check
   npm run test:integration   # optional, needs Docker
   ```

2. Bump the version and update the changelog:

   ```bash
   npm version <patch|minor|major> --no-git-tag-version
   ```

   Set the same version in `server.json` (two places). Then move the
   `## [Unreleased]` notes in `CHANGELOG.md` under the new
   `## [X.Y.Z] - YYYY-MM-DD` heading.

3. Commit and push `main`:

   ```bash
   git commit -am "chore(release): vX.Y.Z"
   git push origin main
   ```

4. Tag and push. This triggers the publish, and the workflow refuses a tag whose
   commit is not on `main`:

   ```bash
   git tag -a vX.Y.Z -m "vX.Y.Z"
   git push origin vX.Y.Z
   ```

5. Watch and verify:

   ```bash
   gh run watch --workflow=release.yml
   npm view mcp-keycloak-admin version
   ```

The workflow then creates the GitHub Release from the matching `CHANGELOG.md`
section.

6. Once npm serves the version, publish `server.json` to the MCP registry. The
   login expires quickly, so sign in just before:

   ```bash
   mcp-publisher login github
   mcp-publisher publish
   ```

## Versioning

[Semantic Versioning](https://semver.org). New tools or optional parameters →
**minor**; bug fixes → **patch**; breaking changes to tool names/inputs or
required configuration → **major**.

## Requirements that bit us once (keep them satisfied)

- `package.json` must keep a `repository.url` matching the GitHub repo, or
  provenance verification fails with `E422`.
