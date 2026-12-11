# W4 - Meta-tools evaluation: `mcp-of-anything`

- **Server**: `https://mcp-of-anything-server.xirothedev.workers.dev/mcp` (remote MCP, streamable HTTP)
- **Repo**: `/Users/xirothedev/workspace/mcp-of-anything` (source not modified)
- **Date**: 2026-12-11
- **Method**: every call went through the authenticated MCP client registered in `opencode.jsonc`, inside a Code Mode sandbox (`tools["mcp-of-anything"].<tool>(args)`). A raw unauthenticated `initialize` POST to the endpoint returns **HTTP 401** with `www-authenticate: Bearer realm="OAuth", ... scope="mcp:read"`, so protocol-level `tools/list` could not be fetched directly; the listing below is what the client exposes.

## Server tool listing (as returned by the client)

| Name | Description (verbatim) | Signature |
|---|---|---|
| `search` | Find tools in the catalog by name, summary or group. | `search({ query: string /* 1..500 */, limit?: integer /* 1..50 */ })` |
| `describe` | Return one tool: group, summary and input JSON schema. | `describe({ tool: string /* 1..128 */ })` |
| `run` | Call one tool by name with JSON arguments. | `run({ tool: string /* 1..128 */, args?: object /* default {} */ })` |
| `execute` | Run short JavaScript against the tools, for example: `const d = await tools.dns_lookup({ name: "example.com" }); return d;` The code runs as an async function body and must return a JSON value. | `execute({ code: string /* 1..20000 */ })` |

### Catalog snapshot

`search({ query: "   " })` returns the whole catalog: **15 tools**.

| Name | Group | Summary |
|---|---|---|
| base64_decode | encoding | Decode base64 to UTF-8 text. |
| base64_encode | encoding | Encode text to base64 (UTF-8 safe). |
| bmi | calculators | Body mass index with its WHO category. |
| currency_convert | finance | Convert an amount between currencies with live ECB reference rates. |
| dns_lookup | network | Resolve DNS records over DNS-over-HTTPS. |
| hash | encoding | Hash text with SHA-1, SHA-256 or SHA-512 (hex digest). |
| json_format | dev | Validate and pretty-print (or minify) a JSON string. |
| jwt_decode | encoding | Decode a JWT header and payload, and report whether it is expired. |
| platform_limits | platform | Text, caption and title limits for a social platform (or all platforms). |
| regex_test | dev | Run a regular expression against text and list matches, groups and an optional replacement. |
| strip_markdown | text | Remove markdown syntax and keep the plain text. |
| tdee | calculators | Basal metabolic rate and total daily energy expenditure (Mifflin-St Jeor). |
| url_decode | encoding | Decode a percent-encoded URL component. |
| url_encode | encoding | Percent-encode text for use in a URL. |
| word_count | text | Count words, characters, lines and sentences of a text. |

## 1. `search`

| Case | Input | Expected | Actual | Pass/Fail |
|---|---|---|---|---|
| Normal query | `{ query: "dns" }` | matching tools | `[{"name":"dns_lookup","group":"network","summary":"Resolve DNS records over DNS-over-HTTPS."}]` | pass |
| Normal query | `{ query: "base64" }` | matching tools | `[{"name":"base64_decode",...},{"name":"base64_encode",...}]` (2 entries) | pass |
| Limit | `{ query: "base64", limit: 1 }` | exactly 1 result | `[{"name":"base64_decode","group":"encoding","summary":"Decode base64 to UTF-8 text."}]` | pass |
| No match | `{ query: "xyzzy" }` | empty list | `[]` | pass |
| Empty query (invalid) | `{ query: "" }` | validation error | `Error: Invalid arguments for tool "mcp-of-anything_search":\n- query: Expected a value with a length of at least 1` | pass |
| Limit below min | `{ query: "dns", limit: 0 }` | validation error | `- limit: Expected a value greater than or equal to 1` | pass |
| Limit above max | `{ query: "dns", limit: 51 }` | validation error | `- limit: Expected a value less than or equal to 50` | pass |
| Wrong limit type | `{ query: "dns", limit: "2" }` | rejected (schema says integer) | accepted, coerced: returned `dns_lookup` | pass (lenient coercion) |
| Missing query | `{}` | validation error | `- query: Missing key` | pass |
| Unicode | `{ query: "héllo" }` | empty list, no crash | `[]` | pass |
| Whitespace only | `{ query: "   " }` | arguably empty/rejected | returns **all 15 tools** (treated as match-all) | pass (note) |

Exact empty-query error, verbatim:

```text
Error: Invalid arguments for tool "mcp-of-anything_search":
- query: Expected a value with a length of at least 1

Arguments provided:
{
  "query": ""
}

Update the arguments and call the tool again.
```

**Verdict: working.** All documented parameters behave; invalid input is rejected with clear messages. Minor notes: a whitespace-only query bypasses the minLength intent and returns the full catalog, and a string `limit` is silently coerced.

## 2. `describe`

| Case | Input | Expected | Actual | Pass/Fail |
|---|---|---|---|---|
| Known tool | `{ tool: "hash" }` | name, group, summary, inputSchema | schema returned (see below) | pass |
| Unknown tool | `{ tool: "nope" }` | error | `Error: unknown tool: nope` | pass |
| Empty tool | `{ tool: "" }` | validation error | `- tool: Expected a value with a length of at least 1` | pass |
| Missing tool | `{}` | validation error | `- tool: Missing key` | pass |
| Meta-tool name | `{ tool: "search" }` | error (not in catalog) | `Error: unknown tool: search` | pass |
| Unicode name | `{ tool: "héllo" }` | error | `Error: unknown tool: héllo` | pass |

Exact `inputSchema` for `hash` (verbatim):

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"text":{"type":"string"},"algorithm":{"default":"sha256","type":"string","enum":["sha1","sha256","sha512"]}},"required":["text","algorithm"],"additionalProperties":false}
```

**Verdict: working.** Note: the schema lists `algorithm` as **required** even though it has a default and the tool runs fine without it (see `run`).

## 3. `run`

| Case | Input | Expected | Actual | Pass/Fail |
|---|---|---|---|---|
| Working tool | `{ tool: "bmi", args: { weight_kg: 70, height_cm: 175 } }` | bmi result | `{"bmi":22.9,"category":"normal"}` | pass |
| Unknown tool | `{ tool: "nope" }` | error | `Error: unknown tool: nope` | pass |
| Missing required arg | `{ tool: "bmi", args: { weight_kg: 70 } }` | validation error | `Error: [{"expected":"number","code":"invalid_type","path":["height_cm"],"message":"Invalid input: expected number, received undefined"}]` | pass |
| Wrong arg type | `{ tool: "bmi", args: { weight_kg: "abc", height_cm: 175 } }` | validation error | `Error: [{"expected":"number","code":"invalid_type","path":["weight_kg"],"message":"Invalid input: expected number, received string"}]` | pass |
| Extra unknown arg | `{ tool: "bmi", args: { weight_kg: 70, height_cm: 175, foo: 1 } }` | error (`additionalProperties: false`) | `{"bmi":22.9,"category":"normal"}` - silently ignored | **fail** |
| Args omitted | `{ tool: "bmi" }` | validation error | two zod issues for `weight_kg` and `height_cm` | pass |
| Empty tool name | `{ tool: "" }` | validation error | `- tool: Expected a value with a length of at least 1` | pass |
| Args wrong type | `{ tool: "bmi", args: "x" }` | validation error | `- args: Expected object` | pass |
| Boundary (zero) | `{ tool: "bmi", args: { weight_kg: 0, height_cm: 175 } }` | validation error (exclusiveMinimum) | `Error: [{"origin":"number","code":"too_small","minimum":0,"inclusive":false,"path":["weight_kg"],"message":"Too small: expected number to be >0"}]` | pass |
| Tool name wrong type | `{ tool: 123 }` | validation error | `- tool: Expected string` | pass |
| Omitted defaulted arg | `{ tool: "hash", args: { text: "abc" } }` | works (algorithm default sha256) | `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad` | pass |
| Empty args object | `{ tool: "bmi", args: {} }` | validation error | two zod issues for `weight_kg` and `height_cm` | pass |

**Verdict: working.** Notes: extra arguments advertised as forbidden by the tool schema are accepted and ignored, and schema-validation failures surface as a raw JSON array of zod issues rather than a human-readable message.

## 4. `execute`

| Case | Input (code) | Expected | Actual | Pass/Fail |
|---|---|---|---|---|
| Arithmetic | `return 1 + 2` | `3` (number) | `"3"` (string) | **fail** |
| One tool | `const r = await tools.hash({ text: "abc" }); return r;` | hash string | `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad` | pass |
| Two tools in sequence | `const a = await tools.base64_encode({ text: "hi" }); const b = await tools.hash({ text: a }); return { a, b };` | object with both | `{"a":"aGk=","b":"96e3186af2815065fbc894de1bdadda7830527fffdba6bdd709789cf0ee79a6a"}` | pass |
| Throw | `throw new Error('boom')` | error propagated | `Error: sandbox error: boom` | pass |
| Infinite loop | `while (true) {}` | interrupted, not hanging | interrupted after **~2722 ms** by Cloudflare: HTTP 503, `Error 1102: Worker exceeded resource limits` | pass (interrupted; ungraceful) |
| Unknown tool | `return tools.nope({});` | error | `Error: sandbox error: unknown tool: nope` | pass |
| Number return | `return 42` | `42` | `"42"` | **fail** |
| Float return | `return 3.14` | `3.14` | `"3.14"` | **fail** |
| Boolean return | `return true` | `true` | `"true"` | **fail** |
| Boolean return | `return false` | `false` | `"false"` | **fail** |
| Null return | `return null` | `null` | `"null"` | **fail** |
| String return | `return "abc"` | `"abc"` | `"abc"` | pass |
| Array return | `return [1, 2, 3]` | `[1,2,3]` | `[1,2,3]` | pass |
| Object return | `return { x: 1 }` | `{"x":1}` | `{"x":1}` | pass |
| No return | `1 + 2` | error or `3` | `Error: MCP tool "execute" on server "mcp-of-anything" failed: Invalid tools/call result: [{"code":"invalid_union",...` (protocol-level error) | **fail** |
| Syntax error | `return (` | parse error | `Error: unexpected token in expression: '}'` | pass |
| Empty code | `""` | validation error | `- code: Expected a value with a length of at least 1` | pass |
| Non-string code | `123` | validation error | `- code: Expected string` | pass |
| Async + await | `const r = await tools.word_count({ text: 'a b c' }); return r;` | word count | `{"words":3,"characters":5,"lines":1,"sentences":1}` | pass |
| Code over max length | 20013-char code | validation error | `- code: Expected a string with at most 20000 code points` | pass |
| Meta-tool in sandbox | `return tools.search({ query: "dns" });` | error (only catalog tools) | `Error: sandbox error: unknown tool: search` | pass |
| Explicit undefined | `return undefined;` | error or null | `Error: ... Invalid tools/call result: [{"code":"invalid_union",...` | **fail** |
| Throw non-Error | `throw "oops"` | error propagated | `Error: sandbox error: oops` | pass |
| Function return | `return (() => 1);` | error (not JSON) | `"() => 1"` (stringified) | **fail** |

**Verdict: partially working.** Tool calls, await/async, errors and complex JSON values work, but primitive return values lose their JSON type and a code path that returns `undefined` produces a protocol-invalid MCP result.

## Bugs (exact reproductions)

1. **Primitive results are stringified** (`execute`). Repro: `execute({ code: "return 1 + 2" })` -> `"3"` (string), expected `3`. Same for `return 42` -> `"42"`, `return true` -> `"true"`, `return null` -> `"null"`. Objects and arrays keep their type, so the serialization path differs per type.
2. **Undefined return breaks the MCP result contract** (`execute`). Repro: `execute({ code: "1 + 2" })` (no `return`) or `execute({ code: "return undefined;" })` -> `Error: MCP tool "execute" on server "mcp-of-anything" failed: Invalid tools/call result: [{"code":"invalid_union","errors":[...]}]`. The server should return `null` or a clean error instead of an invalid content item.
3. **Non-JSON return is stringified instead of rejected** (`execute`). Repro: `execute({ code: "return (() => 1);" })` -> `"() => 1"`.
4. **Infinite loop is killed by the platform, not by a sandbox timeout** (`execute`). Repro: `execute({ code: "while (true) {}" })` -> after ~2722 ms: HTTP 503 `Error 1102: Worker exceeded resource limits ... The Worker script ... exceeded its resource limits (CPU time or memory) and was terminated.` It does not hang, but the whole Worker request is killed with a 503 instead of a controlled `execution timed out` error.
5. **Extra arguments are silently accepted** (`run`). Repro: `run({ tool: "bmi", args: { weight_kg: 70, height_cm: 175, foo: 1 } })` -> `{"bmi":22.9,"category":"normal"}`, while `describe({ tool: "bmi" })` reports `"additionalProperties": false`.
6. **Schema says defaulted property is required** (`describe`). `describe({ tool: "hash" })` returns `"required":["text","algorithm"]`, yet `run({ tool: "hash", args: { text: "abc" } })` succeeds using the `sha256` default.
7. **Whitespace query returns the full catalog** (`search`, minor). Repro: `search({ query: "   " })` -> all 15 tools, although `query` has `minLength 1`.

## Summary

| Tool | Verdict | Pass/Fail |
|---|---|---|
| search | working | 11/11 |
| describe | working | 6/6 |
| run | working (minor arg passthrough) | 11/12 |
| execute | partially working | 15/24 |
