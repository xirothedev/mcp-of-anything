# AGENTS.md - mcp-of-anything

Guide for AI agents working in this repo.

## Read first

- GLOSSARY.md - domain terms. Use them exactly; flag conflicts immediately.
- DESIGN.md - console UI/UX contract.
- docs/adr/ - architecture decisions.

## Toolchain

Bun 1.x is the runtime and package manager (packageManager in the root package.json). One lockfile, Bun workspaces, Turborepo for task caching.

~~~sh
bun install
bun fmt          # format with the root .oxfmtrc.json
bun lint         # lint with the root .oxlintrc.json
bun run check    # typecheck across workspaces
bun test
~~~

Never add per-app lint or format configs; the root configs are the baseline.

## Layout

apps/server, apps/auth, apps/console, packages/catalog, packages/shared, packages/client.

## House rules

- Keep files under 300 lines; split by domain role, not by step number.
- Tool definitions live in packages/catalog and carry a group and an availability flag.
- Anything that needs Workers Paid (Containers, Dynamic Workers) is v2 per ADR 0003.
- Write an ADR when a decision is hard to reverse; keep GLOSSARY.md a pure glossary.
- Console UI lives in DESIGN.md, never in GLOSSARY.md.

## Deploy

Each app owns its wrangler.jsonc. v1 must stay inside the Workers Free limits.
