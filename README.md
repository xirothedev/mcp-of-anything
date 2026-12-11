# mcp-of-anything

One MCP endpoint that gives AI agents the internet tools they cannot run themselves: media, documents, network lookups, encodings, SEO previews, platform metadata, speech, and more.

## How it works

- Agents connect to the hub at /mcp.
- Three meta-tools keep the prompt small: search finds tools, describe returns one tool's schema, and run calls it. Code-mode execute joins when the deployment is on the Workers Paid plan.
- Tools belong to groups. A tenant enables the groups it wants, and the registry only serves enabled tools.
- The catalog is data: adding a tool is one definition, not a new server.

## Monorepo layout

| Path | What it is |
| --- | --- |
| apps/server | MCP resource server and REST API (Cloudflare Worker) |
| apps/auth | OAuth 2.1 authorization server (Cloudflare Worker) |
| apps/console | Web console: tool groups, API keys, consent |
| packages/catalog | Tool definitions and group taxonomy |
| packages/shared | Zod schemas and shared types |
| packages/client | TypeScript client for the hub |

## Getting started

~~~sh
bun install
bun run check
bun test
~~~

Deploy targets live in each app's wrangler.jsonc. v1 runs on the Workers Free plan; Containers and Dynamic Workers are v2 (docs/adr/0003-free-plan-v1.md).
