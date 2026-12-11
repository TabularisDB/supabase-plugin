# Changelog

## 0.1.1 - 2026-12-11

- Use the Supabase mark for the plugin icon, the README banners and the plugin UI, so
  the plugin is recognisable in the registry and the connection picker.
- Use absolute banner URLs in the README so the registry renders them.

## 0.1.0 - 2026-12-11

- Connect a Supabase account with a personal access token, then import a project as a
  connection through the Session pooler or a direct connection. The password is
  verified before the connection is saved.
- Verify TLS against the bundled, fingerprint-pinned Supabase Root 2021 CA.
- Add the PostgreSQL runtime: metadata including triggers, cursor paging, row edits and
  Visual EXPLAIN.
- Add read-only Explorer tabs for the project overview and service health, branches,
  Edge Functions, Storage buckets and security and performance advisors. Paused
  projects say so instead of showing Management API errors, and object names in
  advisor findings are shown as code.
- Add English and Italian translations.
- Add screenshots of the import flow, the Explorer and every service tab.
- Add the JSON-RPC runtime scaffold, development plan, CI and release packaging.
