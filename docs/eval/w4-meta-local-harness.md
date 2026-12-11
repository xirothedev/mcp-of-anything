# W4 - Meta-tools evaluation: search, describe, run, execute

- **Server:** mcp-of-anything (`createMcpServer()` in `apps/server/src/mcp.ts`)
- **Client:** `@modelcontextprotocol/client` 2.5.0 over Streamable HTTP
- **Date:** 2026-12-11
- **Task:** Orca worker `task_f5703e1a93a3`

## Method

The deployed endpoint `https://mcp-of-anything-server.xirothedev.workers.dev/mcp` is live (`GET /health` -> `{"ok":true,"service":"mcp-of-anything-server"}`, HTTP 200), but `/mcp` is protected by OAuth 2.1 resource-server auth: an unauthenticated `initialize` returns HTTP 401 with `www-authenticate: Bearer realm="OAuth", resource_metadata="https://mcp-of-anything-server.xirothedev.workers.dev/.well-known/oauth-protected-resource/mcp", scope="mcp:read"`, and a bogus bearer token returns HTTP 401 with `error="invalid_token"`. No OAuth grant was available in this environment, so the identical `createMcpServer()` was run under `wrangler dev` (workerd, `nodejs_compat`) from a temporary harness outside the repo and driven over Streamable HTTP by the official MCP client. No repo source was modified; the only repo write is this report.

## Server tool listing (tools/list)

| Tool | Description | Input schema |
| --- | --- | --- |
| search | Find tools in the catalog by name, summary or group. | `query` string 1-500 (required), `limit` integer 1-50 (optional) |
| describe | Return one tool: group, summary and input JSON schema. | `tool` string 1-128 (required) |
| run | Call one tool by name with JSON arguments. | `tool` string 1-128 (required), `args` object (default `{}`) |
| execute | Run short JavaScript against the tools, for example: `const d = await tools.dns_lookup({ name: "example.com" }); return d;` The code runs as an async function body and must return a JSON value. | `code` string 1-20000 (required) |

All four schemas carry `"$schema": "https://json-schema.org/draft/2020-12/schema"`.

## search

| Case | Input | Expected | Actual | Pass/Fail |
| --- | --- | --- | --- | --- |
| query dns | `{ query: "dns" }` | dns_lookup hit | `[{"name":"dns_lookup","group":"network","summary":"Resolve DNS records over DNS-over-HTTPS."}]` | PASS |
| query base64 | `{ query: "base64" }` | hits for both base64 tools | `[{"name":"base64_decode","group":"encoding","summary":"Decode base64 to UTF-8 text."},{"name":"base64_encode","group":"encoding","summary":"Encode text to base64 (UTF-8 safe)."}]` | PASS |
| limit 1 | `{ query: "base64", limit: 1 }` | exactly 1 hit | `[{"name":"base64_decode","group":"encoding","summary":"Decode base64 to UTF-8 text."}]` | PASS |
| no match | `{ query: "xyzzy" }` | empty list | `[]` | PASS |
| empty query | `{ query: "" }` | validation error | `Input validation error: Invalid arguments for tool search: query: Too small: expected string to have >=1 characters` | PASS |
| limit 0 | `{ query: "dns", limit: 0 }` | validation error | `Input validation error: Invalid arguments for tool search: limit: Too small: expected number to be >=1` | PASS |
| limit 51 | `{ query: "dns", limit: 51 }` | validation error | `Input validation error: Invalid arguments for tool search: limit: Too big: expected number to be <=50` | PASS |
| limit 1.5 | `{ query: "dns", limit: 1.5 }` | validation error | `Input validation error: Invalid arguments for tool search: limit: Invalid input: expected int, received number` | PASS |
| query 501 chars | `{ query: "x" * 501 }` | validation error | `Input validation error: Invalid arguments for tool search: query: Too big: expected string to have <=500 characters` | PASS |
| unicode query | `{ query: "dnß 🔍" }` | no crash, unicode-safe | `[{"name":"dns_lookup","group":"network","summary":"Resolve DNS records over DNS-over-HTTPS."}]` (non-ASCII chars act as token separators; the `dn` token matches dns_lookup) | PASS |
| limit 50 (boundary) | `{ query: "a", limit: 50 }` | all matches, capped at 50 | 15 hits starting `[{"name":"base64_decode","group":"encoding","summary":"Decode base64 to UTF-8 text."},{"name":"base64_encode","group":"encoding"...` (base64_decode, base64_encode, bmi, currency_convert, dns_lookup, hash, json_format, jwt_decode, platform_limits, regex_test, strip_markdown, tdee, url_decode, url_encode, word_count) | PASS |

Verdict: **working** (11/11). Bounds, empty result and limit behavior match the declared schema.

## describe

| Case | Input | Expected | Actual | Pass/Fail |
| --- | --- | --- | --- | --- |
| known tool | `{ tool: "hash" }` | metadata + input JSON schema | `{"name":"hash","group":"encoding","summary":"Hash text with SHA-1, SHA-256 or SHA-512 (hex digest).","availability":"free","inputSchema":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"text":{"type":"string"},"algorithm":…` (truncated; tail is `"default":"sha256","type":"string","enum":["sha1","sha256","sha512"]},"required":["text","algorithm"],"additionalProperties":false}}`) | PASS (see finding 2) |
| unknown tool | `{ tool: "nope" }` | clear error | `unknown tool: nope` (`isError: true`) | PASS |
| empty tool | `{ tool: "" }` | validation error | `Input validation error: Invalid arguments for tool describe: tool: Too small: expected string to have >=1 characters` | PASS |

Verdict: **working** (3/3).

## run

| Case | Input | Expected | Actual | Pass/Fail |
| --- | --- | --- | --- | --- |
| bmi normal | `{ tool: "bmi", args: { weight_kg: 70, height_cm: 175 } }` | bmi 22.9, normal | `{"bmi":22.9,"category":"normal"}` | PASS |
| unknown tool | `{ tool: "nope", args: {} }` | clear error | `unknown tool: nope` | PASS |
| missing required arg | `{ tool: "bmi", args: { weight_kg: 70 } }` | error naming height_cm | `[\n  {\n    "expected": "number",\n    "code": "invalid_type",\n    "path": [\n      "height_cm"\n    ],\n    "message": "Invalid input: expected number, received undefined"\n  }\n]` (newlines shown as `\n`) | PASS |
| wrong arg type | `{ tool: "bmi", args: { weight_kg: "abc", height_cm: 175 } }` | type error for weight_kg | `[\n  {\n    "expected": "number",\n    "code": "invalid_type",\n    "path": [\n      "weight_kg"\n    ],\n    "message": "Invalid input: expected number, received string"\n  }\n]` | PASS |
| extra unknown arg | `{ tool: "bmi", args: { weight_kg: 70, height_cm: 175, foo: "bar" } }` | extra key ignored or rejected, valid result | `{"bmi":22.9,"category":"normal"}` (zod strips `foo`) | PASS |
| no args field | `{ tool: "bmi" }` | `args` defaults to `{}`, errors for both fields | `[\n  {\n    "expected": "number",\n    "code": "invalid_type",\n    "path": [\n      "weight_kg"\n    ],\n    "message": "Invalid input: expected number, received undefined"\n  },\n  {\n    "expected": "number",\n…` (truncated) | PASS |
| empty tool name | `{ tool: "", args: {} }` | validation error | `Input validation error: Invalid arguments for tool run: tool: Too small: expected string to have >=1 characters` | PASS |
| defaulted arg omitted | `{ tool: "hash", args: { text: "abc" } }` | default algorithm sha256 | `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad` | PASS |
| args wrong type | `{ tool: "hash", args: "nope" }` | validation error | `Input validation error: Invalid arguments for tool run: args: Invalid input: expected record, received string` | PASS |
| args null | `{ tool: "bmi", args: null }` | validation error | `Input validation error: Invalid arguments for tool run: args: Invalid input: expected record, received null` | PASS |
| tool without args | `{ tool: "hash" }` | missing text error | `[\n  {\n    "expected": "string",\n    "code": "invalid_type",\n    "path": [\n      "text"\n    ],\n    "message": "Invalid input: expected string, received undefined"\n  }\n]` | PASS |

Verdict: **working** (11/11).

## execute

| Case | Input | Expected | Actual | Pass/Fail |
| --- | --- | --- | --- | --- |
| 1+2 | `{ code: "return 1 + 2" }` | `3` | `3` | PASS |
| one tool | `{ code: "const r = await tools.hash({ text: \"abc\" }); return r;" }` | sha256 digest | `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad` | PASS |
| two tools in sequence | `{ code: "const a = await tools.hash({ text: \"abc\", algorithm: \"sha1\" }); const b = await tools.bmi({ weight_kg: 70, height_cm: 175 }); return { a, b };" }` | both results | `{"a":"a9993e364706816aba3e25717850c26c9cd0d89d","b":{"bmi":22.9,"category":"normal"}}` | PASS |
| throw | `{ code: "throw new Error(\"boom\")" }` | error mentioning boom | `sandbox error: boom` | PASS |
| infinite loop | `{ code: "while (true) {}" }` | interrupted, no hang | `interrupted` after 805 ms (sandbox wall deadline is 800 ms) | PASS |
| unknown tool | `{ code: "return await tools.nope({});" }` | error naming nope | `sandbox error: unknown tool: nope` | PASS |
| empty code | `{ code: "" }` | validation error | `Input validation error: Invalid arguments for tool execute: code: Too small: expected string to have >=1 characters` | PASS |
| syntax error | `{ code: "return (" }` | syntax error pointing at the code | `unexpected token in expression: '}'` | PASS (message quality noted) |
| return undefined | `{ code: "return undefined" }` | error: return value must be JSON | Client-side `ProtocolError: Invalid tools/call result: [ { "code": "invalid_union", … "path": ["content", 0], "message": "Invalid input" } ]` (truncated) | **FAIL** |
| return null | `{ code: "return null" }` | `null` | `null` | PASS |
| return string | `{ code: "return \"hi\"" }` | `hi` | `hi` | PASS |
| return array | `{ code: "return [1, 2]" }` | `[1,2]` | `[1,2]` | PASS |
| object with undefined property | `{ code: "return { a: undefined, b: 1 }" }` | `{"b":1}` | `{"b":1}` | PASS |

Verdict: **partially working** (12/13). Everything works except returning `undefined`.

## Bugs and findings

### 1. `execute` returns an invalid MCP result when the code returns `undefined` (FAIL)

Repro: `execute({ code: "return undefined" })`.
The sandbox returns `undefined`, and `textResult` builds `{ type: "text", text: JSON.stringify(undefined) }`, i.e. `text: undefined`. The server sends that content block and the client rejects the whole response with `ProtocolError: Invalid tools/call result ... path ["content", 0] ... expected string, received undefined`. The server should reject a non-JSON return value with an `isError` tool result (for example "code must return a JSON value").

### 2. `describe` reports defaulted fields as required (minor)

Repro: `describe({ tool: "hash" })` returns `inputSchema.required: ["text","algorithm"]` even though `algorithm` has `"default": "sha256"` and is optional at runtime (`run({ tool: "hash", args: { text: "abc" } })` succeeds). Clients that trust the schema will always send `algorithm`.

### 3. Zod validation errors are raw issue arrays (minor)

Repro: `run({ tool: "bmi", args: { weight_kg: 70 } })` returns a pretty-printed JSON array of Zod issues instead of a readable sentence. The content is accurate but noisy for an agent.

### 4. `execute` syntax errors point at the wrapper (minor)

Repro: `execute({ code: "return (" })` returns `unexpected token in expression: '}'`. The `'}'` comes from the async-function wrapper, so the message does not point at the user's code.

### 5. Sandbox interruption works (positive)

`execute({ code: "while (true) {}" })` returned `interrupted` after 805 ms and the server handled later calls normally. No hang.

## Summary

| Tool | Cases | Pass | Fail | Verdict |
| --- | --- | --- | --- | --- |
| search | 11 | 11 | 0 | working |
| describe | 3 | 3 | 0 | working |
| run | 11 | 11 | 0 | working |
| execute | 13 | 12 | 1 | partially working |
| **Total** | **38** | **37** | **1** | |