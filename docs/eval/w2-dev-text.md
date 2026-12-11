# Evaluation: text and dev tools

- Server: `mcp-of-anything` (`https://mcp-of-anything-server.xirothedev.workers.dev/mcp`)
- Date: 2026-12-11
- Method: each tool was inspected with `describe` first, then exercised through the documented `run({ tool, args })` meta-tool. String results are shown JSON-escaped (`\n` = newline) so whitespace is visible. Long values are truncated at 200 chars.
- Pass/fail convention: a row is judged on the tool's own return value. Where the MCP client re-encodes a value on the way back (empty text arrives as `null`; JSON text is re-parsed into an object so indentation is invisible), the raw value was verified through the `execute` sandbox (`tools.<name>(...)` inside the server sandbox) and is shown as `raw: ...` in the actual column.

## strip_markdown (text)

`describe` input schema: `{ markdown: string }` (required; `additionalProperties: false`).

| case | input | expected | actual | pass/fail |
|---|---|---|---|---|
| headings | `# Hello\n## Sub\n### H3` | `Hello\nSub\nH3` | `Hello\nSub\nH3` | pass |
| bold / italic | `**bold** and *italic* and _under_ and __double__` | `bold and italic and under and double` | `bold and italic and under and double` | pass |
| links | `[OpenAI](https://openai.com) and <https://auto.link>` | inline link -> text; autolink left alone | `OpenAI and <https://auto.link>` | pass |
| images | `![alt text](./img.png)` | `alt text` | `alt text` | pass |
| inline code | ``Use `npm install` now.`` | `Use npm install now.` | `Use npm install now.` | pass |
| fenced code block | `` ```js\nconst x = 1;\n``` `` | `const x = 1;` (fence removed) | `const x = 1;` | pass |
| blockquote | `> quoted line\n> second` | `quoted line\nsecond` | `quoted line\nsecond` | pass |
| lists | `- item a\n- item b\n\n1. one\n2. two` | `item a\nitem b\none\ntwo` | `item a\nitem b\none\ntwo` | pass |
| hr | `before\n\n---\n\nafter` | `before\n\nafter` (hr removed) | `before\n\n\n\nafter` (hr removed, blank lines kept) | pass |
| empty string | `""` | `""` | `null` via run; `raw: ""` in sandbox | pass |
| plain text | `no markup here` | unchanged | `no markup here` | pass |
| mixed document | `` # Title\n\nSome **bold** and [link](https://x.y) with `code`.\n\n> quote\n\n- a\n- b\n\n---\n\n![img](i.png) `` | plain text | `Title\n\nSome bold and link with code.\nquote\na\nb\n\n\n\nimg` | pass |
| unicode | `# Título 😀\n\n**negrito** café` | `Título 😀\n\nnegrito café` | `Título 😀\n\nnegrito café` | pass |
| CRLF input | `# H\r\n\r\ntext **b**` | `H\r\n\r\ntext b` | `H\r\n\r\ntext b` | pass |
| unclosed fence | `` ```\ncode line\n `` | `code line` | `code line` | pass |
| heading without space | `#NoSpace heading` | unchanged (not a heading) | `#NoSpace heading` | pass |
| snake_case identifier | `some_var_name and __init__` | `some_var_name and init` | `somevarname and init` | **fail** |
| escaped markers | `` \*not italic\* and `not code` `` | `` *not italic* and `not code` `` | `\not italic\ and \not code\` | **fail** |
| whitespace only | `"   \n\t "` | `""` | `null` via run; `raw: ""` in sandbox | pass |
| wrong type | `{ markdown: 123 }` | validation error | `Invalid input: expected string, received number` | pass |
| missing parameter | `{}` | validation error | `Invalid input: expected string, received undefined` | pass |

**Verdict: partially working (19 pass / 2 fail).**

Bugs:

1. Intraword underscores are treated as emphasis and removed. Repro:
   ```
   run({ tool: "strip_markdown", args: { markdown: "some_var_name and __init__" } })
   // actual: "somevarname and init"   expected: "some_var_name and init"
   ```
   Cause (source): `.replace(/[*_~]{1,3}([^*_~]+)[*_~]{1,3}/g, '$1')` also matches `_var_` inside a word.
2. Backslash escapes are not honored. Repro:
   ```
   run({ tool: "strip_markdown", args: { markdown: "\\*not italic\\*" } })
   // actual: "\\not italic\\"   expected: "*not italic*"
   ```

## word_count (text)

`describe` input schema: `{ text: string }` (required).

| case | input | expected | actual | pass/fail |
|---|---|---|---|---|
| single sentence | `The quick brown fox jumps over the lazy dog.` | 9 words, 1 line, 1 sentence | `{words:9, characters:44, lines:1, sentences:1}` | pass |
| multi-line | `Hello world\nSecond line here\nThird line!` | 7 words, 3 lines | `{words:7, characters:40, lines:3, sentences:1}` | pass |
| empty string | `""` | zeros (lines 1) | `{words:0, characters:0, lines:1, sentences:0}` | pass |
| unicode / emoji | `héllo wörld 😀 🎉 日本語` | 5 words; characters note below | `{words:5, characters:21, lines:1, sentences:1}` | pass |
| whitespace only | `"   \n\t "` | 0 words, 2 lines | `{words:0, characters:6, lines:2, sentences:0}` | pass |
| multiple sentences | `One. Two! Three? Four; five` | 4 sentences | `{words:5, characters:27, lines:1, sentences:4}` | pass |
| punctuation only | `!!!` | 0 words (arguably) | `{words:1, characters:3, lines:1, sentences:1}` | pass |
| no space after period | `Hello.World` | 1 sentence (no split) | `{words:1, characters:11, lines:1, sentences:1}` | pass |
| tabs as separators | `a\tb\tc` | 3 words | `{words:3, characters:5, lines:1, sentences:1}` | pass |
| CRLF | `line1\r\nline2` | 2 words, 2 lines | `{words:2, characters:12, lines:2, sentences:1}` | pass |
| wrong type | `{ text: 42 }` | validation error | `Invalid input: expected string, received number` | pass |
| missing parameter | `{}` | validation error | `Invalid input: expected string, received undefined` | pass |

**Verdict: working (12 pass / 0 fail).**

Notes:
- `characters` is `text.length`, i.e. UTF-16 code units: each emoji counts as 2 (`😀` alone = 2).
- `sentences` splits on `[.!?]+\s`, so a final punctuation mark counts (trailing empty part is filtered) but a punctuation mark without following whitespace does not split.
- Punctuation-only text counts as one word because words are whitespace-separated tokens.

## regex_test (dev)

`describe` input schema: `{ pattern: string, flags: string (default "g"), text: string (maxLength 100000), replacement?: string }`; `pattern`, `flags`, `text` are listed as required.

| case | input | expected | actual | pass/fail |
|---|---|---|---|---|
| basic match, flags `g` | `pattern:"\\d+", flags:"g", text:"a1 b22 c333"` | 3 matches with indexes | `count:3`, matches `1@1, 22@4, 333@8` | pass |
| no `g` flag | `pattern:"\\d+", flags:"", text:"a1 b22 c333"` | must still return all matches | `count:3` (same as above; `g` is appended) | pass |
| no `g`, with `i` | `pattern:"[a-z]+", flags:"i", text:"AbC def"` | case-insensitive, all matches | `count:2` (`AbC@0`, `def@4`) | pass |
| named groups | `pattern:"(?<year>\\d{4})-(?<month>\\d{2})", flags:"g", text:"2024-01 and 2025-12"` | matches + groups | `count:2`; `groups:["2024","01"]`, `groups:["2025","12"]` (names not returned) | pass |
| unnamed groups | `pattern:"(\\w+)@(\\w+)", flags:"g", text:"a@b c@d"` | groups per match | `count:2`; `groups:["a","b"]`, `groups:["c","d"]` | pass |
| replacement, numbered | `pattern:"(\\d+)-(\\d+)", flags:"g", text:"10-20 30-40", replacement:"$2/$1"` | swapped | `replaced:"20/10 40/30"` | pass |
| replacement, named | `pattern:"(?<y>\\d{4})", flags:"g", text:"in 2024 and 2025", replacement:"[$<y>]"` | `in [2024] and [2025]` | `in [2024] and [2025]` | pass |
| replacement, `$&` | `pattern:"\\w+", flags:"g", text:"a b", replacement:"<$&>"` | `<a> <b>` | `<a> <b>` | pass |
| invalid pattern | `pattern:"(", flags:"g", text:"abc"` | clear error | `Invalid regular expression: /(/g: Unterminated group` | pass |
| invalid flag | `pattern:"a", flags:"z", text:"abc"` | clear error | `Invalid flags supplied to RegExp constructor 'zg'` | pass |
| duplicate flag | `pattern:"a", flags:"gg", text:"abc"` | clear error | `Invalid flags supplied to RegExp constructor 'gg'` | pass |
| no match | `pattern:"zzz", flags:"g", text:"abc"` | empty list | `{count:0, matches:[]}` | pass |
| empty text | `pattern:"a*", flags:"g", text:""` | one empty match (JS semantics) | `count:1`, `match:""@0` | pass |
| unicode property escape | `pattern:"\\p{L}+", flags:"gu", text:"café 日本"` | 2 matches | `count:2` (`café@0`, `日本@5`) | pass |
| missing `flags` | `pattern:"a", text:"aaa"` | default `g` | `count:3` | pass |
| missing `text` | `pattern:"a", flags:"g"` | validation error | `Invalid input: expected string, received undefined` | pass |

**Verdict: working (16 pass / 0 fail).**

Notes:
- `g` is always appended, so omitting it still lists every match (as required by the task).
- Named-group values are returned positionally in `groups`; group names are not part of the output. `$<name>` still works in `replacement` because the regex itself keeps the names.
- Source caps results at 200 matches (`MAX_MATCHES`); not exercised.
- The JSON schema marks `flags` required even though the code defaults it to `g`; omitting it works.

## json_format (dev)

`describe` input schema: `{ json: string, indent: integer (default 2, min 0, max 8) }`; `json` and `indent` are listed as required.

| case | input | expected | actual | pass/fail |
|---|---|---|---|---|
| valid object | `json:"{\"a\":1,\"b\":[1,2,{\"c\":true}]}", indent:2` | pretty-printed string | run: parsed object; `raw: {\n  "a": 1,\n  "b": [\n    1,\n    2,\n    {\n      "c": true\n    }\n  ]\n}` | pass |
| nested array | `json:"[[1,[2,3]],{\"x\":[null,\"s\"]}]", indent:2` | pretty-printed string | run: parsed array; formatting verified in sandbox | pass |
| minified input, indent 0 | `json:"{\n  \"a\": 1,\n  \"b\": [1, 2]\n}", indent:0` | `{"a":1,"b":[1,2]}` | run: `{a:1,b:[1,2]}`; `raw: {"a":1,"b":[1,2]}` | pass |
| invalid JSON | `json:"{oops", indent:2` | clear error | `Expected property name or '}' in JSON at position 1 (line 1 column 2)` | pass |
| empty string | `json:"", indent:2` | clear error | `Unexpected end of JSON input` | pass |
| default indent (omitted) | `json:"{\"a\":1}"` | 2-space indent (schema says required) | works, indent 2 | pass |
| indent 8 | `json:"{\"a\":1,\"b\":[2]}", indent:8` | 8-space indent | `raw: {\n        "a": 1,\n        "b": [\n                2\n        ]\n}` | pass |
| indent -1 | `json:"{\"a\":1}", indent:-1` | validation error | `Too small: expected number to be >=0` | pass |
| indent 9 | `json:"{\"a\":1}", indent:9` | validation error | `Too big: expected number to be <=8` | pass |
| indent 2.5 | `json:"{\"a\":1}", indent:2.5` | validation error | `Invalid input: expected int, received number` | pass |
| indent as string | `json:"{\"a\":1}", indent:"2"` | validation error | `Invalid input: expected number, received string` | pass |
| scalar number | `json:"42", indent:2` | `"42"` | `"42"` | pass |
| scalar string | `json:"\"hi\"", indent:2` | `"\"hi\""` | `"\"hi\""` | pass |
| null | `json:"null", indent:2` | `"null"` | `"null"` | pass |
| unicode | `json:"{\"emoji\":\"😀\",\"jp\":\"日本語\"}", indent:2` | preserved | `{emoji:"😀", jp:"日本語"}` | pass |
| trailing comma | `json:"{\"a\":1,}", indent:2` | clear error | `Expected double-quoted property name in JSON at position 7 (line 1 column 8)` | pass |
| duplicate keys | `json:"{\"a\":1,\"a\":2}", indent:2` | last wins | `{a:2}` | pass |
| big integer | `json:"{\"n\":12345678901234567890}", indent:2` | exact value ideally | `{n:12345678901234567000}` (JS number precision) | pass |
| missing json | `{ indent: 2 }` | validation error | `Invalid input: expected string, received undefined` | pass |

**Verdict: working (19 pass / 0 fail).**

Notes:
- Through `run`, object/array results come back as already-parsed JSON values, so the indentation is invisible to the caller (indent 0, 2 and 8 look identical). The raw formatted strings above were verified through the `execute` sandbox and are correct.
- `indent` is marked required in the JSON schema but the code defaults it to 2; omitting it succeeds.
- Duplicate keys collapse (last wins) and integers beyond 2^53 lose precision, both standard `JSON.parse` behavior.

## Summary

| tool | verdict | pass | fail |
|---|---|---|---|
| strip_markdown | partially working | 19 | 2 |
| word_count | working | 12 | 0 |
| regex_test | working | 16 | 0 |
| json_format | working | 19 | 0 |