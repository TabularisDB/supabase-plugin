<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/TabularisDB/tabularis/main/.github/assets/banner-dark.png" />
    <img src="https://raw.githubusercontent.com/TabularisDB/tabularis/main/.github/assets/banner-light.png" alt="Tabularis" width="600" />
  </picture>
  <br/>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/supabase-banner-dark.svg" />
    <img src="./assets/supabase-banner-light.svg" alt="Supabase cloud workspace" width="600" />
  </picture>
</div>

# supabase-plugin

<p align="center">
  <a href="https://github.com/TabularisDB/supabase-plugin/actions/workflows/ci.yml"><img src="https://github.com/TabularisDB/supabase-plugin/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
</p>

A [Supabase](https://supabase.com/) cloud workspace in development for
[Tabularis](https://github.com/TabularisDB/tabularis), the open-source database client.

> **Development status:** The runtime scaffold handles plugin startup and shutdown.
> The first milestone connects a Supabase account and imports a project as a
> PostgreSQL connection. See the [implementation plan](docs/IMPLEMENTATION_PLAN.md).

## Table of Contents

- [Features](#features)
- [Connection Configuration](#connection-configuration)
- [Installation](#installation)
- [How It Works](#how-it-works)
- [Supported Operations](#supported-operations)
- [Building from Source](#building-from-source)
- [Development](#development)
- [Changelog](#changelog)
- [License](#license)

## Features

The first release targets three workflows:

- Connect a Supabase account, then import a project as a Tabularis connection without
  copying connection strings by hand.
- Browse the project's schemas and run SQL in the editor and notebooks, with paging
  and Visual EXPLAIN.
- Open the project's services from the Explorer: overview and health, branches,
  Edge Functions, Storage buckets and advisors.

## Connection Configuration

Connection handling is planned. Imported connections will use the project's
**Session pooler** by default, which works over IPv4 and supports the prepared
statements that result paging uses. The direct connection is available for projects
with IPv6 connectivity or the IPv4 add-on. TLS is always verified against the
Supabase Root 2021 CA bundled in [`certs/`](certs/).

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

| Method | Current behavior |
| --- | --- |
| `initialize`, `ping` | Acknowledge the request with a null result. |
| `test_connection` | Return error `-32000` explaining that connectivity is planned. |
| Other methods, including `execute_query` | Return JSON-RPC error `-32601` (method not found). |

## Building from Source

With Node.js 22+ and pnpm 10 installed, run from the repository root:

```sh
pnpm install
pnpm build
```

The runtime is written to `dist/driver.js`. To install the build into your local
Tabularis plugin directory, run `pnpm install:dev` and restart Tabularis.

## Development

### Running tests

```sh
pnpm build
pnpm test
pnpm format:check
```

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

For a release, align the versions in `package.json` and `.tabularium` and add a
versioned changelog entry. Pushing a matching `v*` tag builds the platform archives
and attaches them, the manifest and their checksums to the GitHub release.

## Changelog

See the [changelog](CHANGELOG.md) for changes by version.

## License

[Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for third-party attributions.
Supabase names and marks belong to Supabase Inc.; this project is not affiliated with
Supabase.
