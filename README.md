<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/TabularisDB/tabularis/main/.github/assets/banner-dark.png" />
    <img src="https://raw.githubusercontent.com/TabularisDB/tabularis/main/.github/assets/banner-light.png" alt="Tabularis" width="600" />
  </picture>
  <br/>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/TabularisDB/supabase-plugin/main/assets/supabase-banner-dark.svg" />
    <img src="https://raw.githubusercontent.com/TabularisDB/supabase-plugin/main/assets/supabase-banner-light.svg" alt="Supabase cloud workspace" width="600" />
  </picture>
</div>

# supabase-plugin

<p align="center">
  <a href="https://github.com/TabularisDB/supabase-plugin/actions/workflows/ci.yml"><img src="https://github.com/TabularisDB/supabase-plugin/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
</p>

A [Supabase](https://supabase.com/) cloud workspace in development for
[Tabularis](https://github.com/TabularisDB/tabularis), the open-source database client.

> **Development status:** Preview. You can connect a Supabase account, import a project
> as a PostgreSQL connection and browse its services read-only. Tested end to end against
> a live Supabase project; see the [implementation plan](docs/IMPLEMENTATION_PLAN.md)
> for what comes next.

## Table of Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Connection Configuration](#connection-configuration)
- [Security](#security)
- [Installation](#installation)
- [How It Works](#how-it-works)
- [Supported Operations](#supported-operations)
- [Building from Source](#building-from-source)
- [Development](#development)
- [Changelog](#changelog)
- [License](#license)

## Features

- **Account sign-in and project import.** Connect a Supabase account with a personal
  access token, pick an organization and project, and import it as a Tabularis
  connection without copying connection strings by hand. The password is checked
  before the connection is saved.
- **PostgreSQL.** Browse schemas, tables, views, triggers and routines, run SQL in the editor and
  notebooks with server-side paging, edit rows and use Visual EXPLAIN.
- **Project services in the Explorer.** Each row opens an editor tab:

  | Service | What it shows |
  | --- | --- |
  | Overview | Project status, region, Postgres version, live service health and the connected user. |
  | Branches | Preview and persistent branches, with their Git branch and pull request. |
  | Edge Functions | Deployed functions with status, version and JWT verification. |
  | Storage | Buckets and whether they are public. |
  | Advisors | Security and performance findings from the database linter. |

  Every tab links to the matching page of the Supabase dashboard. This release only
  reads: it never creates, deploys, pauses or deletes anything.

## Screenshots

Captured in Tabularis against a dedicated demo project with sample data. No real
customer data or credentials are shown.

![Project import with the Session pooler](screenshots/import.png)
![Explorer and project overview](screenshots/overview.png)
![Table data with JSONB](screenshots/data.png)
![SQL console results](screenshots/query.png)
![Visual EXPLAIN](screenshots/explain.png)
![Security advisors](screenshots/advisors.png)
![Storage buckets](screenshots/storage.png)
![Edge Functions](screenshots/functions.png)

## Connection Configuration

1. In Tabularis, add a connection and choose **Supabase**, or open
   **Settings › Plugins › Supabase › Connect Supabase**.
2. Paste a [personal access token](https://supabase.com/dashboard/account/tokens)
   (`sbp_…`). Tabularis keeps it in the system keychain.
3. Choose the organization and project, then the connection type:

   | Connection | Endpoint | When to use it |
   | --- | --- | --- |
   | Session pooler (default) | `aws-…pooler.supabase.com:5432`, user `postgres.<ref>` | Works on IPv4 networks and supports every editor feature. |
   | Direct connection | `db.<ref>.supabase.co:5432`, user `postgres` | Needs IPv6 connectivity or the IPv4 add-on. |

   The transaction pooler (port 6543) is not offered: it does not keep a session
   between statements, which breaks the cursors and prepared statements that result
   paging uses.
4. Enter the database password. The Management API does not expose it; you can reset
   it under **Project Settings › Database** in the dashboard. Tabularis tests the
   login, then saves the connection with the password in the keychain.

The connection stores the project reference, name and organization next to its
credentials, so the service tabs know which project to manage. Service tabs use the
account token; SQL uses only the saved connection's own user and password.

## Security

- **TLS is always verified.** Supabase signs its pooler and database certificates with
  its own root CA. The plugin bundles the public
  [Supabase Root 2021 CA](certs/supabase-root-2021-ca.crt), checks its pinned SHA-256
  fingerprint at startup and adds it to the system roots. Host names are verified;
  certificate verification is never turned off.
- **Credentials stay in the host.** The account token and database passwords live in
  the system keychain. The UI hands them to Tabularis and cannot read them back. The
  runtime receives the token only for account requests and never copies it into a
  connection.
- **Errors do not echo secrets.** Management API errors use fixed messages, and the
  runtime removes connection URIs, access tokens, API keys and JWTs from any error it
  returns.

## Installation

There is no published release yet. To try the scaffold locally, follow
[Building from Source](#building-from-source). Release archives target Linux, macOS
and Windows on x64 and ARM64. Each ZIP contains the runtime, its production
dependencies and the `.tabularium` manifest. Tabularis runs the plugin with Node.js
22 or later.

## How It Works

Tabularis starts `dist/driver.js` with Node.js and sends one JSON-RPC 2.0 message per
line over stdin. The runtime writes responses to stdout and uses the request ID to
identify each reply. The
[plugin guide](https://github.com/TabularisDB/tabularis/blob/main/plugins/PLUGIN_GUIDE.md)
defines the host contract, including the provider account and workspace extensions
that cloud plugins use.

## Supported Operations

| Group | Methods |
| --- | --- |
| Lifecycle | `initialize`, `ping` |
| Metadata | `test_connection`, `get_databases`, `get_schemas`, `get_tables`, `get_columns`, `get_indexes`, `get_foreign_keys`, `get_views`, `get_view_definition`, `get_view_columns`, `get_routines`, `get_routine_parameters`, `get_routine_definition`, `get_triggers`, `get_trigger_definition`, `get_schema_snapshot`, `get_all_columns_batch`, `get_all_foreign_keys_batch` |
| Queries and rows | `execute_query` (cursor paging, 10,000-row and 8 MiB limits), `explain_query`, `insert_record`, `update_record`, `delete_record` |
| Account extension | `account_projects`, `account_project`, `account_import` (host import only), `account_overview`, `account_branches`, `account_functions`, `account_buckets`, `account_advisors` |
| Connection extension | `supabase_context`, `supabase_status` |

Other methods, including DDL generation, return JSON-RPC error `-32601`. Statements time
out after 30 seconds.

## Building from Source

With Node.js 22+ and pnpm 10 installed, run from the repository root:

```sh
pnpm install
pnpm --dir ui install
pnpm build
```

The runtime is written to `dist/driver.js` and the UI bundles to `ui/dist/`. To install
the build into your local Tabularis plugin directory, run `pnpm install:dev` and
restart Tabularis. `pnpm package` writes the release archive for the current platform.

## Development

### Running tests

```sh
pnpm build
pnpm test            # runtime: protocol, account, extension scope, TLS, SQL paging
pnpm test:ui         # UI helpers and locale coverage
pnpm typecheck:ui
pnpm format:check
```

Two opt-in tests use the network:

- `SQL_PAGINATION_TEST_URL=postgresql://…` runs the paging tests against a real
  PostgreSQL server. CI uses a `postgres:17` service.
- `SUPABASE_LIVE_TLS=1` completes a TLS handshake with a Supabase pooler and verifies
  its certificate with the bundled CA. It needs no credentials.

### Manual JSON-RPC test

```sh
echo '{"jsonrpc":"2.0","id":1,"method":"initialize"}' | node dist/driver.js
```

The reply contains the same ID and a null result.

### Contributing and releases

Open a focused PR against `main` with a Conventional Commits title such as
`feat(account): import a project through the session pooler`. Describe how to verify
the change and which Supabase resources it needs. Never commit access tokens,
database passwords or API keys, including in test fixtures.

Translations live in `locales/` (English and Italian). Add every new key to each
file; `pnpm test:ui` fails when a key is missing.

For a release, align the versions in `package.json` and `.tabularium` and add a
versioned changelog entry. Pushing a matching `v*` tag builds the platform archives
and attaches them, the manifest and their checksums to the GitHub release.

## Changelog

See the [changelog](CHANGELOG.md) for changes by version.

## License

[Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for third-party attributions.
Supabase names and marks belong to Supabase Inc.; this project is not affiliated with
Supabase.
