# Supabase cloud workspace implementation plan

Supabase projects are PostgreSQL databases with a Management API around them. The
plugin follows the provider-workspace model of the
[Neon plugin](https://github.com/TabularisDB/neon-plugin): the user connects a Supabase
account once, imports a project as a regular Tabularis connection, and manages the
project's services from native Explorer rows and editor tabs.

Each step below must be validated against a real Supabase project, not only against
a local PostgreSQL server. Endpoints marked *beta* or *experimental* in the
[Management API reference](https://api.supabase.com/api/v1) must degrade to a clear
"unavailable" state instead of failing the whole workspace.

## Ground rules

- **Account credentials stay in the host.** The personal access token is stored by
  Tabularis with `usePluginAccount().connect()` and only reaches the runtime inside the
  `account` extension scope. UI code never reads it back.
- **SQL access comes from the saved connection.** Database methods use the host,
  user and password of the active connection, never the account token or another
  connection's credentials.
- **TLS is always verified.** Supabase endpoints present certificates issued by the
  Supabase Root 2021 CA. The plugin bundles that public CA and pins its SHA-256
  fingerprint. It never disables certificate verification.
- **No hidden side effects.** Discovery and import only read. Anything that creates,
  rotates, deploys, pauses or deletes a resource needs its own explicit action and
  confirmation.

## 1. Connect an account and import a project

> **Status:** implemented; needs a live import against a real project.

- Store a Supabase personal access token (`sbp_…`) as the account credential.
- List organizations (`GET /v1/organizations`) and projects (`GET /v1/projects`), with
  status and region.
- Resolve the connection endpoint from the Supavisor configuration
  (`GET /v1/projects/{ref}/config/database/pooler`). Default to the **Session pooler**
  (port 5432, user `postgres.<ref>`): it works over IPv4, and it supports the named
  prepared statements and cursors that result paging relies on. Offer the **direct
  connection** (`db.<ref>.supabase.co`) as an option and explain that it needs IPv6
  or the IPv4 add-on. Do not offer the transaction pooler for the SQL editor.
- The Management API does not return the database password. Ask for it once during
  import. Tabularis keeps it in the system keychain with the connection.
- Save the project reference, name and organization in the connection's provider
  bundle, so the workspace can resolve the project without asking again.

Validation: unit tests with a mocked Management API (token errors, empty accounts,
paused projects, missing pooler configuration) and a live import of a test project.

## 2. Reach SQL parity with the Neon runtime

> **Status:** runtime ported and tested against PostgreSQL 17; Supabase-specific checks pending.

Reuse the tested PostgreSQL runtime: databases, schemas, tables, columns, indexes,
foreign keys, views, routines, cursor-based paging with byte limits, row edits that
bind values and quote identifiers, and Visual EXPLAIN. Check Supabase-specific
behaviour: internal schemas (`auth`, `storage`, `realtime`, `extensions`, `graphql`,
`vault`, `supabase_migrations`), row-level security on tables the `postgres` role does
not own, and statement timeouts configured on the project.

## 3. Read-only service panels

> **Status:** implemented; needs live verification of each Management API response.

Explorer rows open editor tabs for:

- **Overview**: project status, region, Postgres version and service health
  (`GET /v1/projects/{ref}/health`).
- **Branches**: preview and persistent branches (`GET /v1/projects/{ref}/branches`).
- **Edge Functions**: deployed functions with status, version and JWT verification.
- **Storage**: buckets with their visibility.
- **Advisors**: security and performance lints. These endpoints are experimental.

Each panel has a link to the matching page of the Supabase dashboard.

## 4. Branch connections and branch management

Import a branch as its own connection, using the branch's database endpoint
(`GET /v1/branches/{id}`). Then add create, reset and delete actions with typed
confirmations. Merging and pushing branches stay out of scope until the workflow is
designed.

## 5. Edge Functions

Show a function's source (`GET …/functions/{slug}/body`) in the native code editor,
deploy changes with `POST …/functions/deploy`, and read logs through the analytics
endpoints. Function secrets are listed by name only.

## 6. Auth and Storage data

Browse Auth users and Storage objects. This needs the project's secret API key, which
is a separate, opt-in credential stored with the connection. Writes require
confirmation.

## 7. Sign-in without a token

Replace the personal access token with a Supabase OAuth app, once the host supports a
provider OAuth redirect. Investigate temporary login roles
(`POST /v1/projects/{ref}/cli/login-role`, *experimental*) for password-less,
read-only sessions.

## 8. Qualify the first release

Record the tested project configuration (region, Postgres version, compute size,
pooler mode) and the token scopes required. Verify installation from the packaged
archives on every platform, publish a prerelease and submit the tested manifest to
the registry.
