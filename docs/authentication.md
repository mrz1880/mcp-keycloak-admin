# Authentication tools

Tools for authentication flows and required actions. Copy a
built-in flow first, customize the copy, then bind it to a realm flow slot.

Keycloak refuses to add, move or delete the steps of a built-in flow, but it does
let their requirement change. A wrong binding or requirement can lock everyone
out of a realm, administrators included: keep a way in that does not depend on
the flow you edit, such as a service account.

Reading flows needs the `view-realm` role; changing them needs `manage-realm`.

## `keycloak_auth_flows_list` [R]

List the realm's authentication flows. No parameters. Returns `id`, `alias`,
`builtIn` (and optional `description` / `topLevel`).

## `keycloak_auth_flow_executions_list` [R]

List executions (steps) for one flow.

| Parameter   | Type   | Required | Description        |
| ----------- | ------ | -------- | ------------------ |
| `flowAlias` | string | yes      | Source flow alias. |

## `keycloak_auth_authenticator_providers_list` [R]

List authenticator provider ids that can be added as executions. No parameters.

## `keycloak_auth_flow_copy` [W]

Copy a flow to a new alias (`POST .../authentication/flows/{alias}/copy`).

| Parameter   | Type   | Required | Description             |
| ----------- | ------ | -------- | ----------------------- |
| `flowAlias` | string | yes      | Source flow alias.      |
| `newName`   | string | yes      | Alias for the new flow. |

## `keycloak_auth_flow_bind` [D]

Bind a flow to a realm flow slot. It applies at once to every login using that
slot. Only a top-level flow of the right kind is accepted: a `client-flow` for
`clientAuthenticationFlow`, a `basic-flow` for the others. Only that slot is sent
to Keycloak, the other realm settings are left alone.

| Parameter   | Type    | Required | Description                                                                                                                                                     |
| ----------- | ------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `binding`   | enum    | yes      | `browserFlow`, `registrationFlow`, `directGrantFlow`, `resetCredentialsFlow`, `clientAuthenticationFlow`, `dockerAuthenticationFlow` or `firstBrokerLoginFlow`. |
| `flowAlias` | string  | yes      | Flow alias to bind.                                                                                                                                             |
| `confirm`   | boolean | no       | Must be `true` without elicitation.                                                                                                                             |

## `keycloak_auth_flow_execution_add` [W]

Add an authenticator to a flow or sub-flow.

| Parameter    | Type   | Required | Description                                        |
| ------------ | ------ | -------- | -------------------------------------------------- |
| `flowAlias`  | string | yes      | Flow or nested sub-flow alias.                     |
| `providerId` | string | yes      | From `keycloak_auth_authenticator_providers_list`. |

## `keycloak_auth_flow_execution_update` [D]

Change the requirement of a step. The confirmation names the step, its flow, and
the current and new requirement.

| Parameter     | Type    | Required | Description                                  |
| ------------- | ------- | -------- | -------------------------------------------- |
| `flowAlias`   | string  | yes      | Flow that owns the step.                     |
| `executionId` | string  | yes      | From `keycloak_auth_flow_executions_list`.   |
| `requirement` | enum    | yes      | One of the `requirementChoices` of the step. |
| `confirm`     | boolean | no       | Must be `true` without elicitation.          |

## `keycloak_auth_flow_execution_raise_priority` / `_lower_priority` [W]

Reorder an execution within its flow.

| Parameter     | Type   | Required | Description                                |
| ------------- | ------ | -------- | ------------------------------------------ |
| `executionId` | string | yes      | From `keycloak_auth_flow_executions_list`. |

## `keycloak_auth_flow_execution_delete` [D]

Delete a step and every step it holds. The confirmation names them all.

| Parameter     | Type    | Required | Description                                |
| ------------- | ------- | -------- | ------------------------------------------ |
| `flowAlias`   | string  | yes      | Flow that owns the step.                   |
| `executionId` | string  | yes      | From `keycloak_auth_flow_executions_list`. |
| `confirm`     | boolean | no       | Must be `true` without elicitation.        |

## `keycloak_auth_required_actions_list` [R]

List the realm's required actions. No parameters. Returns `alias`, `name`,
`enabled`, `defaultAction`.

## `keycloak_auth_required_action_set_enabled` [W]

Enable or disable a required action by alias.

| Parameter | Type    | Required | Description                           |
| --------- | ------- | -------- | ------------------------------------- |
| `alias`   | string  | yes      | The required action alias.            |
| `enabled` | boolean | yes      | Whether the action should be enabled. |
