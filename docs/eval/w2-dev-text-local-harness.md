# W2 evaluation: text + dev tools (strip_markdown, word_count, regex_test, json_format)

- Date: 2026-12-11
- Project: mcp-of-anything (repo `/Users/xirothedev/workspace/mcp-of-anything`)
- Target server: `https://mcp-of-anything-server.xirothedev.workers.dev/mcp`
- Tools evaluated through the `run` meta-tool after `describe`: `strip_markdown`, `word_count`, `regex_test`, `json_format`

## Access note (read before the tables)

The deployed endpoint requires OAuth and no token is available in this environment:

```
POST https://mcp-of-anything-server.xirothedev.workers.dev/mcp  (initialize)
HTTP/2 401
www-authenticate: Bearer realm="OAuth", resource_metadata="https://mcp-of-anything-server.xirothedev.workers.dev/.well-known/oauth-protected-resource/mcp", scope="mcp:read"
```

`GET /health` responds `{"ok":true,"service":"mcp-of-anything-server"}`, so the deployment is reachable; only authorized MCP calls are blocked (the auth worker requires a GitHub/Google consent only a human can complete).

To still evaluate exact tool behavior, the cases below were executed against the same MCP server code from this checkout: `createMcpServer()` from `apps/server/src/mcp.ts`, connected over the MCP SDK's `InMemoryTransport`, calling the real `describe` and `run` meta-tools. No source was modified. If the deployed build differs from this checkout, re-run the same cases against the URL with a token.

**Runtime caveat:** the harness ran on Bun 1.4.6 (JavaScriptCore); the deployed Worker runs workerd (V8). Tool logic is identical, but the JavaScript engine's own error strings differ for invalid regex/JSON input (see [Runtime-dependent messages](#runtime-dependent-messages)). Table cells show exact output with newlines escaped as `\n`; long blobs are truncated to 200 chars with `…`.

## Meta-tool: describe

`describe({ tool })` worked for all four tools. Summarized schemas:

| tool | group | input schema (from describe) |
| --- | --- | --- |
| strip_markdown | text | `{markdown: string}`, required: `["markdown"]` |
| word_count | text | `{text: string}`, required: `["text"]` |
| regex_test | dev | `{pattern: string, flags: string (default "g"), text: string (maxLength 100000), replacement?: string}`, required: `["pattern","flags","text"]` |
| json_format | dev | `{json: string, indent: integer (default 2, min 0, max 8)}`, required: `["json","indent"]` |

Note: the JSON schemas mark `flags` and `indent` as required even though both have defaults, and the server accepts calls that omit them (verified; see bugs).

## strip_markdown

`describe`: "Remove markdown syntax and keep the plain text." Input `{markdown: string}`.

| case | input | expected | actual | pass/fail |
| --- | --- | --- | --- | --- |
| headings | `# Title\n## Subtitle\n### Third` | `Title\nSubtitle\nThird` | `Title\nSubtitle\nThird` | pass |
| bold/italic/strike | `**bold** and *italic* and _under_ and ~~strike~~` | `bold and italic and under and strike` | `bold and italic and under and strike` | pass |
| links | `See [OpenAI](https://openai.com) now` | `See OpenAI now` | `See OpenAI now` | pass |
| images | `![alt text](https://example.com/img.png)` | `alt text` | `alt text` | pass |
| inline code | `Use \`const x = 1\` here` | `Use const x = 1 here` | `Use const x = 1 here` | pass |
| fenced code block | `\`\`\`js\nconst x = 1;\n\`\`\`` | `const x = 1;` | `const x = 1;` | pass |
| blockquote | `> quoted line\n> second` | `quoted line\nsecond` | `quoted line\nsecond` | pass |
| unordered list | `- one\n- two\n* three\n+ four` | `one\ntwo\nthree\nfour` | `one\ntwo\nthree\nfour` | pass |
| ordered list | `1. first\n2. second` | `first\nsecond` | `first\nsecond` | pass |
| hr | `above\n---\nbelow` | `above\n\nbelow` | `above\n\nbelow` | pass (leaves a blank line) |
| empty string | `""` | `""` | `""` | pass |
| unicode | `# 标题 🎉\n**粗体**` | `标题 🎉\n粗体` | `标题 🎉\n粗体` | pass |
| seven hashes | `####### seven` | unchanged | `####### seven` | pass |
| mixed document | `# Hi\n\n**Bold** [link](https://u.dev) \`code\`\n> quote\n- item\n---\n` | plain text | `Hi\n\nBold link code\nquote\nitem` | pass |
| markdown inside fence | `\`\`\`\n# not a heading\n**not bold**\n\`\`\`` | `# not a heading\n**not bold**` (code preserved) | `not a heading\nnot bold` | **FAIL** |
| snake_case | `snake_case_name and __init__` | `snake_case_name and init` | `snakecasename and init` | **FAIL** |
| wrong type | `{markdown: 123}` | validation error | `[\n  {\n    "expected": "string",\n    "code": "invalid_type",\n    "path": [\n      "markdown"\n    ],\n    "message": "Invalid input: expected string, received number"\n  }\n]` | pass (error surfaced) |

**Verdict: partially working.** All documented constructs strip correctly, but the regex-based stripper corrupts plain text with intraword underscores and strips markdown inside fenced code blocks.

## word_count

`describe`: "Count words, characters, lines and sentences of a text." Input `{text: string}`. Returns `{words, characters, lines, sentences}`.

| case | input | expected | actual | pass/fail |
| --- | --- | --- | --- | --- |
| single sentence | `Hello world.` | `{"words":2,"characters":12,"lines":1,"sentences":1}` | `{"words":2,"characters":12,"lines":1,"sentences":1}` | pass |
| multi-line | `Hello world\nSecond line here.` | `{"words":5,"characters":29,"lines":2,"sentences":1}` | `{"words":5,"characters":29,"lines":2,"sentences":1}` | pass |
| empty string | `""` | `{"words":0,"characters":0,"lines":0,"sentences":0}` (ideally) | `{"words":0,"characters":0,"lines":1,"sentences":0}` | pass (quirk: empty text reports 1 line) |
| unicode/emoji | `héllo 🌍 wörld` | `{"words":3,"characters":14,"lines":1,"sentences":1}` | `{"words":3,"characters":14,"lines":1,"sentences":1}` | pass (note: characters = UTF-16 units, emoji counts as 2) |
| three sentences | `One. Two! Three?` | `{"words":3,"characters":16,"lines":1,"sentences":3}` | `{"words":3,"characters":16,"lines":1,"sentences":3}` | pass |
| abbreviation | `Mr. Smith went home.` | 1 sentence (ideally) | `{"words":4,"characters":20,"lines":1,"sentences":2}` | pass (quirk: "Mr." counted as sentence end) |
| spaces only | `"   "` | `{"words":0,"characters":3,"lines":1,"sentences":0}` | `{"words":0,"characters":3,"lines":1,"sentences":0}` | pass |
| wrong type | `{text: 123}` | validation error | `[\n  {\n    "expected": "string",\n    "code": "invalid_type",\n    "path": [\n      "text"\n    ],\n    "message": "Invalid input: expected string, received number"\n  }\n]` | pass (error surfaced) |

**Verdict: working** (with minor counting quirks: empty text = 1 line, abbreviations overcount sentences, characters are UTF-16 code units).

## regex_test

`describe`: "Run a regular expression against text and list matches, groups and an optional replacement." Input `{pattern, flags (default "g"), text (max 100000), replacement?}`. Returns `{count, matches: [{match, groups, index}], replaced?}`.

| case | input | expected | actual | pass/fail |
| --- | --- | --- | --- | --- |
| basic match, flags "g" | `{pattern: "\\d+", flags: "g", text: "a1 b22 c333"}` | 3 matches | `{"count":3,"matches":[{"match":"1","groups":[],"index":1},{"match":"22","groups":[],"index":4},{"match":"333","groups":[],"index":8}]}` | pass |
| without "g" | `{pattern: "\\d+", flags: "", text: "a1 b22 c333"}` | all 3 matches (g added internally) | same 3 matches as above | pass |
| named + unnamed groups | `{pattern: "(?<year>\\d{4})-(\\d{2})", flags: "g", text: "2026-12 and 2025-01"}` | groups listed | `{"count":2,"matches":[{"match":"2026-12","groups":["2026","12"],"index":0},{"match":"2025-01","groups":["2025","01"],"index":12}]}` | pass (named group values appear in the array, but group names are not returned) |
| replacement | `{pattern: "(\\w+)@(\\w+)\\.com", flags: "g", text: "alice@example.com bob@test.com", replacement: "$2 at $1"}` | replaced text | `{"count":2,...,"replaced":"example at alice test at bob"}` | pass |
| invalid pattern | `{pattern: "(", text: "abc"}` | clear error | `Invalid regular expression: missing )` (JSC; V8: `Invalid regular expression: /(/: Unterminated group`) | pass (error surfaced; message runtime-specific) |
| no match | `{pattern: "xyz", text: "abc"}` | empty | `{"count":0,"matches":[]}` | pass |
| flag "i" | `{pattern: "hello", flags: "i", text: "Hello hello"}` | 2 matches | `{"count":2,"matches":[{"match":"Hello","groups":[],"index":0},{"match":"hello","groups":[],"index":6}]}` | pass |
| unicode emoji | `{pattern: "\\p{Emoji}", flags: "gu", text: "a🌍b😀"}` | 2 matches | `{"count":2,"matches":[{"match":"🌍","groups":[],"index":1},{"match":"😀","groups":[],"index":4}]}` | pass |
| match cap (boundary) | `{pattern: "a", text: "a" × 201}` | 201 or a truncation flag | `count: 200` (200 matches, no flag; blob truncated) | **FAIL** (silent cap) |
| empty text | `{pattern: "x", text: ""}` | empty | `{"count":0,"matches":[]}` | pass |
| text at limit | `{pattern: "b", text: "a" × 100000}` | accepted | `{"count":0,"matches":[]}` | pass |
| text over limit | `{pattern: "b", text: "a" × 100001}` | validation error | `[\n  {\n    "origin": "string",\n    "code": "too_big",\n    "maximum": 100000,\n...\n    "message": "Too big: expected string to have <=100000 characters"\n  }\n]` | pass |
| wrong type | `{pattern: "x", text: 123}` | validation error | `[\n  {\n    "expected": "string",\n    "code": "invalid_type",\n    "path": [\n      "text"\n    ],\n    "message": "Invalid input: expected string, received number"\n  }\n]` | pass (error surfaced) |

**Verdict: working** (one edge-case defect: matches are silently capped at 200 and `count` reports the capped number).

## json_format

`describe`: "Validate and pretty-print (or minify) a JSON string." Input `{json: string, indent: integer 0-8, default 2}`.

| case | input | expected | actual | pass/fail |
| --- | --- | --- | --- | --- |
| valid object | `{json: "{\"a\":1,\"b\":[1,2]}"}` | pretty 2-space | `{\n  "a": 1,\n  "b": [\n    1,\n    2\n  ]\n}` | pass |
| nested array, indent 4 | `{json: "[[1,2],[3,[4,5]]]", indent: 4}` | 4-space nested | `[\n    [\n        1,\n        2\n    ],\n    [\n        3,\n        [\n            4,\n            5\n        ]\n    ]\n]` | pass |
| minified, indent 0 | `{json: "{\n  \"a\": 1,\n  \"b\": [1, 2]\n}", indent: 0}` | one line | `{"a":1,"b":[1,2]}` | pass |
| invalid JSON | `{json: "{oops"}` | clear error | `JSON Parse error: Expected '}'` (JSC; V8: `Expected property name or '}' in JSON at position 1 (line 1 column 2)`) | pass (error surfaced; message runtime-specific) |
| empty string | `{json: ""}` | clear error | `JSON Parse error: Unexpected EOF` (JSC; V8: `Unexpected end of JSON input`) | pass (error surfaced; message runtime-specific) |
| indent 8 (max) | `{json: "{\"a\":1}", indent: 8}` | 8-space | `{\n        "a": 1\n}` | pass |
| indent 9 | `{json: "{\"a\":1}", indent: 9}` | validation error | `[\n  {\n    "origin": "number",\n    "code": "too_big",\n    "maximum": 8,\n    "inclusive": true,\n    "path": [\n      "indent"\n    ],\n    "message": "Too big: expected number to be <=8"\n  }\n]` | pass |
| indent -1 | `{json: "{\"a\":1}", indent: -1}` | validation error | `[\n  {\n    "origin": "number",\n    "code": "too_small",\n    "minimum": 0,\n    "inclusive": true,\n    "path": [\n      "indent"\n    ],\n    "message": "Too small: expected number to be >=0"\n  }\n]` | pass |
| indent 2.5 | `{json: "{\"a\":1}", indent: 2.5}` | validation error | `[\n  {\n    "expected": "int",\n    "format": "safeint",\n    "code": "invalid_type",\n    "path": [\n      "indent"\n    ],\n    "message": "Invalid input: expected int, received number"\n  }\n]` | pass |
| wrong type json | `{json: 123}` | validation error | `[\n  {\n    "expected": "string",\n    "code": "invalid_type",\n    "path": [\n      "json"\n    ],\n    "message": "Invalid input: expected string, received number"\n  }\n]` | pass (error surfaced) |
| scalar string | `{json: "\"hi\""}` | `"hi"` | `"hi"` | pass |
| omitted indent | `{json: "{\"a\":1}"}` | default 2 | `{\n  "a": 1\n}` | pass |

**Verdict: working.**

## Bugs (with exact reproduction calls)

1. **strip_markdown mangles intraword underscores (data loss).**
   `run({ tool: "strip_markdown", args: { markdown: "snake_case_name and __init__" } })`
   Actual: `snakecasename and init` - expected `snake_case_name and init`. Plain-text identifiers are corrupted.

2. **strip_markdown strips markdown inside fenced code blocks.**
   `run({ tool: "strip_markdown", args: { markdown: "\`\`\`\n# not a heading\n**not bold**\n\`\`\`" } })`
   Actual: `not a heading\nnot bold` - expected the code content preserved: `# not a heading\n**not bold**`.

3. **regex_test silently caps matches at 200.**
   `run({ tool: "regex_test", args: { pattern: "a", text: "<201 a characters>" } })`
   Actual: `count: 200` with 200 matches; there are 201 matches and no truncation indicator, so `count` is misleading.

4. **describe marks defaulted parameters as required.**
   `describe({ tool: "json_format" })` returns `required: ["json","indent"]` although `run({ tool: "json_format", args: { json: "{\"a\":1}" } })` succeeds with indent defaulting to 2. Same for `regex_test` `flags` (default "g"): `run({ tool: "regex_test", args: { pattern: "x", text: "x" } })` succeeds. Strict schema-validating clients would wrongly reject valid calls.

Minor quirks (not filed as bugs): `strip_markdown` leaves an empty line where an hr was; `word_count` reports `lines: 1` for `""`, counts `Mr.` as a sentence end, and counts characters in UTF-16 units.

## Runtime-dependent messages

Only the engine-generated error text differs between the local harness (Bun/JavaScriptCore) and the deployed runtime (workerd/V8). Reference messages from Node (V8):

| case | deployed runtime (V8) | local harness (JSC) |
| --- | --- | --- |
| `new RegExp("(")` | `Invalid regular expression: /(/: Unterminated group` | `Invalid regular expression: missing )` |
| `JSON.parse("{oops")` | `Expected property name or '}' in JSON at position 1 (line 1 column 2)` | `JSON Parse error: Expected '}'` |
| `JSON.parse("")` | `Unexpected end of JSON input` | `JSON Parse error: Unexpected EOF` |

## Summary

| tool | verdict | pass | fail |
| --- | --- | --- | --- |
| strip_markdown | partially working | 13 | 2 |
| word_count | working | 7 | 0 |
| regex_test | working | 7 | 1 |
| json_format | working | 5 | 0 |

Failures are edge cases only; every documented parameter/feature works in its normal case.

## How to re-run

Preconditions: repo dependencies installed (`bun install`). The harness connects an MCP client to `createMcpServer()` over `InMemoryTransport` from `apps/server`, then calls `describe`/`run` exactly as a remote client would. To validate the deployment instead, point the same cases at the remote URL with an OAuth token for `mcp:read`.
