# Changelog

## Unreleased

- Connect a Supabase account with a personal access token, then import a project as a
  connection through the Session pooler or a direct connection. The password is
  verified before the connection is saved.
- Verify TLS against the bundled, fingerprint-pinned Supabase Root 2021 CA.
- Add the PostgreSQL runtime: metadata, cursor paging, row edits and Visual EXPLAIN.
- Add read-only Explorer tabs for the project overview and service health, branches,
  Edge Functions, Storage buckets and security and performance advisors. Paused
  projects say so instead of showing Management API errors.
- Add English and Italian translations.
- Add the JSON-RPC runtime scaffold, development plan, CI and release packaging.
