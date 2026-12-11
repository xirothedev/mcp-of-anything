# W1 encoding tools evaluation

- Task: `task_c20d7a08b8f9`
- Date: 2026-12-11
- Target: `mcp-of-anything` MCP server (encoding group)
- Tools: `base64_encode`, `base64_decode`, `url_encode`, `url_decode`, `hash`, `jwt_decode`

## Method

Deployed endpoint checks:

- `GET https://mcp-of-anything-server.xirothedev.workers.dev/health` -> `200 {"ok":true,"service":"mcp-of-anything-server"}`
- `POST https://mcp-of-anything-server.xirothedev.workers.dev/mcp` (MCP `initialize`) -> `401` empty body with `www-authenticate: Bearer realm="OAuth", resource_metadata="https://mcp-of-anything-server.xirothedev.workers.dev/.well-known/oauth-protected-resource/mcp", scope="mcp:read"`. Sign-in is GitHub/Google only, so the deployed endpoint was not callable without user credentials.

The tool logic was evaluated by connecting an MCP `Client` to the server's own `createMcpServer()` over `InMemoryTransport` (the pattern in `apps/server/src/mcp.test.ts`) and calling the same meta-tools the remote server exposes: `describe({ tool })` first, then `run({ tool, args })` for every case. Runtime: `Bun 1.4.6-canary.1+dac8e3b0f (macOS arm64)`. Successful values are runtime-independent; the wording of errors raised by `atob`, `decodeURIComponent` and `JSON.parse` is runtime-specific and may differ on Cloudflare workerd.

All six `describe` calls returned `isError: false` with the expected input schemas.

## base64_encode

| Case | Input | Expected | Actual | Pass/Fail |
| --- | --- | --- | --- | --- |
| normal | `{"text":"hello"}` | `aGVsbG8=` | `aGVsbG8=` | pass |
| empty | `{"text":""}` | `""` | `""` | pass |
| unicode | `{"text":"Xin chào 🚀"}` | base64 of UTF-8 bytes | `WGluIGNow6BvIPCfmoA=` | pass |
| wrong type | `{"text":123}` | validation error | `[\n  {\n    "expected": "string",\n    "code": "invalid_type",\n    "path": [\n      "text"\n    ],\n    "message": "Invalid input: expected string, received number"\n  }\n]` | pass |
| missing required | `{}` | validation error | same Zod array with `"message": "Invalid input: expected string, received undefined"` | pass |
| lone surrogate | `{"text":"a\uD800b"}` | U+FFFD replacement encoded | `Ye+/vWI=` | pass |

Verdict: **working**. UTF-8 handling is correct (independently checked: `Xin chào 🚀` -> `58 69 6e 20 63 68 c3 a0 6f 20 f0 9f 9a 80`).

## base64_decode

| Case | Input | Expected | Actual | Pass/Fail |
| --- | --- | --- | --- | --- |
| roundtrip `hello` | `{"text":"aGVsbG8="}` | `hello` | `hello` | pass |
| roundtrip unicode | `{"text":"WGluIGNow6BvIPCfmoA="}` | `Xin chào 🚀` | `Xin chào 🚀` | pass |
| invalid characters | `{"text":"!!!not-base64!!!"}` | error | `The string contains invalid characters.` | pass |
| missing padding | `{"text":"aGVsbG8"}` | `hello` (lenient) or error | `hello` | pass |
| length mod 4 = 1 | `{"text":"a"}` | error | `The string contains invalid characters.` | pass |
| extra padding | `{"text":"aGVsbG8=="}` | error | `The string contains invalid characters.` | pass |
| embedded space | `{"text":"aGVs bG8="}` | `hello` (lenient) or error | `hello` | pass |
| newline | `{"text":"aGVs\nbG8="}` | `hello` (lenient) or error | `hello` | pass |
| invalid UTF-8 bytes | `{"text":"/w=="}` | `�` or error | `�` | pass |
| URL-safe alphabet | `{"text":"-_-_"}` | error (not standard base64) | `The string contains invalid characters.` | pass |
| empty | `{"text":""}` | `""` | `""` | pass |
| wrong type | `{"text":42}` | validation error | Zod `invalid_type` array (`"message": "Invalid input: expected string, received number"`) | pass |

Verdict: **working**. Lenient in the browser `atob` way (missing padding, embedded whitespace accepted); invalid UTF-8 is silently replaced with U+FFFD rather than rejected.

## url_encode

| Case | Input | Expected | Actual | Pass/Fail |
| --- | --- | --- | --- | --- |
| mixed | `{"text":"a b&c=d/é"}` | `a%20b%26c%3Dd%2F%C3%A9` | `a%20b%26c%3Dd%2F%C3%A9` | pass |
| empty | `{"text":""}` | `""` | `""` | pass |
| unreserved characters | `{"text":"AZaz09-_.!~*'()"}` | unchanged | `AZaz09-_.!~*'()` | pass |
| unicode | `{"text":"Xin chào 🚀"}` | `Xin%20ch%C3%A0o%20%F0%9F%9A%80` | `Xin%20ch%C3%A0o%20%F0%9F%9A%80` | pass |
| wrong type | `{"text":true}` | validation error | Zod `invalid_type` array (`"message": "Invalid input: expected string, received boolean"`) | pass |

Verdict: **working** (matches `encodeURIComponent`).

## url_decode

| Case | Input | Expected | Actual | Pass/Fail |
| --- | --- | --- | --- | --- |
| basic | `{"text":"a%20b%26c%3Dd"}` | `a b&c=d` | `a b&c=d` | pass |
| roundtrip | `{"text":"a%20b%26c%3Dd%2F%C3%A9"}` | `a b&c=d/é` | `a b&c=d/é` | pass |
| malformed | `{"text":"%E0%A4%A"}` | error | `URI error` | pass |
| lone percent | `{"text":"%"}` | error | `URI error` | pass |
| plus sign | `{"text":"a+b"}` | `a+b` (not form decoding) | `a+b` | pass |
| empty | `{"text":""}` | `""` | `""` | pass |
| emoji | `{"text":"%F0%9F%9A%80"}` | `🚀` | `🚀` | pass |
| lowercase hex | `{"text":"%c3%a9"}` | `é` | `é` | pass |

Verdict: **working** (matches `decodeURIComponent`; `+` is intentionally not converted to space).

## hash

Known vectors: SHA-1("abc") = `a9993e364706816aba3e25717850c26c9cd0d89d`, SHA-256("abc") = `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`, SHA-512("abc") = `ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f`.

| Case | Input | Expected | Actual | Pass/Fail |
| --- | --- | --- | --- | --- |
| sha1 | `{"text":"abc","algorithm":"sha1"}` | `a9993e364706816aba3e25717850c26c9cd0d89d` | `a9993e364706816aba3e25717850c26c9cd0d89d` | pass |
| sha256 | `{"text":"abc","algorithm":"sha256"}` | `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad` | same | pass |
| sha512 | `{"text":"abc","algorithm":"sha512"}` | `ddaf35a193...54ca49f` (full vector above) | same | pass |
| default (omitted) | `{"text":"abc"}` | SHA-256 of `abc` | `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad` | pass |
| empty text | `{"text":"","algorithm":"sha256"}` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | same | pass |
| unicode | `{"text":"Xin chào 🚀","algorithm":"sha256"}` | node:crypto reference | `0af0676d0867da414f185d5f4298745349b053f34cbfc97281689000999b7ae4` | pass |
| invalid algorithm | `{"text":"abc","algorithm":"md5"}` | validation error | `[\n  {\n    "code": "invalid_value",\n    "values": [\n      "sha1",\n      "sha256",\n      "sha512"\n    ],\n    "path": [\n      "algorithm"\n    ],\n    "message": "Invalid option: expected one of \"sha1\"\|` … (227 chars, truncated at 200) | pass |
| uppercase algorithm | `{"text":"abc","algorithm":"SHA256"}` | validation error | same `invalid_value` array | pass |
| wrong text type | `{"text":5,"algorithm":"sha256"}` | validation error | Zod `invalid_type` array | pass |

Verdict: **working**. Every digest matched an independent `node:crypto` reference; default algorithm is `sha256`.

## jwt_decode

Token notation used in the table:

- `H` = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9` (header `{"alg":"HS256","typ":"JWT"}`)
- `P` = `eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjIwMDAwMDAwMDB9` (exp 2000000000, future)
- `Pexp` = `eyJzdWIiOiIxMjM0NTY3ODkwIiwiZXhwIjoxMDAwMDAwMDAwfQ` (exp 1000000000, past)
- `S` = `SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c`

| Case | Input | Expected | Actual | Pass/Fail |
| --- | --- | --- | --- | --- |
| valid JWT, future exp | `{"token":"H.P.S"}` | header+payload decoded, `expired:false` | `{"header":{"alg":"HS256","typ":"JWT"},"payload":{"sub":"1234567890","name":"John Doe","iat":1516239022,"exp":2000000000},"expired":false}` | pass |
| expired JWT | `{"token":"H.Pexp.sig"}` | `expired:true` | `{"header":{"alg":"HS256","typ":"JWT"},"payload":{"sub":"1234567890","exp":1000000000},"expired":true}` | pass |
| two segments only | `{"token":"H.P"}` | error `not a JWT` | `{"header":{"alg":"HS256","typ":"JWT"},"payload":{"sub":"1234567890","name":"John Doe","iat":1516239022,"exp":2000000000},"expired":false}` | **fail** |
| garbage `not.a.jwt` | `{"token":"not.a.jwt"}` | error | `JSON Parse error: Unrecognized token '�'` | pass |
| single segment | `{"token":"garbage"}` | error `not a JWT` | `not a JWT` | pass |
| empty | `{"token":""}` | error `not a JWT` | `not a JWT` | pass |
| no exp claim | `{"token":"H.eyJzdWIiOiJ4In0.sig"}` | `expired:false` | `{"header":{...},"payload":{"sub":"x"},"expired":false}` | pass |
| exp as string | `{"token":"H.eyJleHAiOiIxMDAwMDAwMDAwIn0.sig"}` | `expired:true` (or reject non-numeric exp) | `{"header":{...},"payload":{"exp":"1000000000"},"expired":false}` | **fail** |
| invalid JSON payload | `{"token":"H.bm90anNvbg.sig"}` | error | `JSON Parse error: Unexpected identifier "notjson"` | pass |
| invalid base64 header | `{"token":"!!!.P.sig"}` | error | `The string contains invalid characters.` | pass |
| trailing dot (empty signature) | `{"token":"H.P."}` | decoded (structurally 3 segments) | decodes, `expired:false` | pass |
| four segments | `{"token":"H.H.sig.extra"}` | error `not a JWT` | `{"header":{"alg":"HS256","typ":"JWT"},"payload":{"alg":"HS256","typ":"JWT"},"expired":false}` | **fail** |
| base64url `-`/`_` normalization | `{"token":"eyJhbGciOiJub25lIn0.eyJuIjowLCJzIjoiPj4-Pz8_fn5-IiwiYXJyIjpbMCwwXX0.sig"}` | payload `{"n":0,"s":">>>???~~~","arr":[0,0]}` | `{"header":{"alg":"none"},"payload":{"n":0,"s":">>>???~~~","arr":[0,0]},"expired":false}` | pass |

Verdict: **partially working**. Decoding, expiry detection and base64url normalization work for well-formed tokens, but malformed token structure is accepted.

## Bugs

### BUG-1: `jwt_decode` accepts tokens with no signature segment (and 4+ segments)

A JWT compact serialization has exactly three segments; the code only rejects fewer than two (`parts.length < 2`), so two-segment tokens are decoded as valid JWTs. Four-segment tokens and a trailing dot are also accepted.

Reproduction:

```
run({ tool: "jwt_decode", args: { token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjIwMDAwMDAwMDB9" } })
```

Actual: `{"header":{"alg":"HS256","typ":"JWT"},"payload":{"sub":"1234567890","name":"John Doe","iat":1516239022,"exp":2000000000},"expired":false}`

Expected: error `not a JWT`.

### BUG-2: `jwt_decode` treats a non-numeric `exp` as not expired

`exp` is only compared when it is a number; a string `exp` in the past reports `expired:false`. RFC 7519 requires `exp` to be a NumericDate.

Reproduction:

```
run({ tool: "jwt_decode", args: { token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOiIxMDAwMDAwMDAwIn0.sig" } })
```

Actual: `{"header":{"alg":"HS256","typ":"JWT"},"payload":{"exp":"1000000000"},"expired":false}`

Expected: `expired:true`, or an error rejecting a non-numeric `exp`.

### BUG-3 (schema contract): `hash` describe marks `algorithm` required although it has a default

`describe({ tool: "hash" })` returns `"required":["text","algorithm"]`, but `run({ tool: "hash", args: { text: "abc" } })` succeeds and defaults to sha256. A client that validates arguments against the advertised schema is forced to send `algorithm`.

Reproduction:

```
describe({ tool: "hash" })
```

Actual: `inputSchema.required` = `["text","algorithm"]`

Expected: `["text"]` (algorithm has `"default":"sha256"`).

## Observations (not counted as failures)

- `base64_decode` replaces invalid UTF-8 with U+FFFD instead of erroring (`/w==` -> `�`), and accepts missing padding and embedded whitespace, but rejects URL-safe base64 and doubled padding.
- `url_decode` does not convert `+` to a space (correct for `decodeURIComponent`; worth knowing for form-encoded input).
- Malformed percent-encoding errors read `URI error` (Bun wording; workerd may word it differently).
- Invalid arguments come back as a raw Zod issue JSON array rather than a human-readable message.

## Summary

| Tool | Verdict | Cases |
| --- | --- | --- |
| base64_encode | working | 6/6 pass |
| base64_decode | working | 12/12 pass |
| url_encode | working | 5/5 pass |
| url_decode | working | 8/8 pass |
| hash | working | 9/9 pass |
| jwt_decode | partially working | 10/13 pass (3 fail) |