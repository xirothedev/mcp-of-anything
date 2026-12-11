# W3 domain evaluation: platform + calculators + finance + network

Server: `mcp-of-anything` (https://mcp-of-anything-server.xirothedev.workers.dev/mcp)
Date: 2026-12-11. Method: `describe` first, then `run` every documented parameter and an edge case. Long blobs truncated to 200 chars. Source was read for confirmation only; nothing was modified.

## platform_limits

Schema: `{ platform?: string }` (no required fields). Documented behavior: limits for one platform or all.

| case | input | expected | actual | pass/fail |
|---|---|---|---|---|
| all platforms | `{}` | list of 12 platforms | 12 entries, x first (`{"platform":"x","text":280,"name":50,"bio":160}` ... `{"platform":"pinterest","description":500}`) | pass |
| named | `{platform:"x"}` | x only | `[{"platform":"x","text":280,"name":50,"bio":160}]` | pass |
| named | `{platform:"youtube"}` | youtube only | `[{"platform":"youtube","title":100,"description":5000}]` | pass |
| unknown | `{platform:"myspace"}` | empty or helpful error | `[]` (empty array, no error) | pass (debatable UX; empty list is a valid answer) |
| case-insensitive | `{platform:"YouTube"}` | youtube entry | `[{"platform":"youtube",...}]` | pass |
| empty string | `{platform:""}` | all platforms (falsy) | all 12 platforms | pass |
| wrong type | `{platform:5}` | validation error | `Invalid input: expected string, received number` (path `platform`) | pass |

Verdict: **working**. No bug. Minor note: an unknown platform silently returns `[]` rather than an error; acceptable, but a message would be friendlier.

## bmi

Schema: `{ weight_kg: number >0, height_cm: number >0 }` (both required).

| case | input | expected | actual | pass/fail |
|---|---|---|---|---|
| normal | 70 / 175 | 22.9 normal | `{"bmi":22.9,"category":"normal"}` | pass |
| underweight | 50 / 175 | 16.3 underweight | `{"bmi":16.3,"category":"underweight"}` | pass |
| overweight boundary | 76.6 / 175 | ~25 overweight | `{"bmi":25,"category":"overweight"}` | pass |
| just below 25 | 76.3 / 175 | 24.9 normal | `{"bmi":24.9,"category":"normal"}` | pass |
| obese boundary | 91.9 / 175 | ~30 obese | `{"bmi":30,"category":"obese"}` | pass |
| just below 30 | 91.5 / 175 | 29.9 overweight | `{"bmi":29.9,"category":"overweight"}` | pass |
| "overweight" sample | 100 / 175 | 32.7 (obese, actually) | `{"bmi":32.7,"category":"obese"}` | pass (32.7 is obese per WHO; label in task was illustrative) |
| obese | 120 / 175 | 39.2 obese | `{"bmi":39.2,"category":"obese"}` | pass |
| zero height | 70 / 0 | validation error | `Too small: expected number to be >0` (path `height_cm`) | pass |
| negative height | 70 / -175 | validation error | `Too small: expected number to be >0` (path `height_cm`) | pass |
| zero weight | 0 / 175 | validation error | `Too small: expected number to be >0` (path `weight_kg`) | pass |
| missing weight | `{height_cm:175}` | validation error | `Invalid input: expected number, received undefined` (path `weight_kg`) | pass |
| wrong type | `{weight_kg:"70", height_cm:175}` | validation error | `Invalid input: expected number, received string` (path `weight_kg`) | pass |
| extra property | `{weight_kg:70,height_cm:175,foo:1}` | ignored or rejected (additionalProperties:false) | `{"bmi":22.9,"category":"normal"}` (foo silently ignored) | fail (minor: schema says additionalProperties false but extra keys are accepted) |
| NaN | `weight_kg: NaN` | validation error | `Invalid input: expected number, received null` (JSON turns NaN into null) | pass (reasonable) |
| huge weight | `weight_kg:1e308, height_cm:1` | finite number | `{"bmi":null,"category":"obese"}` | fail (Infinity is serialized as null but still categorized; no overflow guard) |
| tiny values | 0.001 / 0.001 | 10,000,000 | `{"bmi":10000000,"category":"obese"}` | pass |

Verdict: **working** (core math and WHO boundaries correct). Minor defects: extra properties accepted despite `additionalProperties:false`, and overflow yields `bmi: null` with a category.

## tdee

Schema: `{ weight_kg>0, height_cm>0, age: int>0, sex: "male"|"female", activity: sedentary|light|moderate|active|very_active (default moderate) }`. Formula: Mifflin-St Jeor, then rounded.

| case | input | expected | actual | pass/fail |
|---|---|---|---|---|
| male moderate | 80/180/30 male moderate | BMR 1780, TDEE 2759 | `{"bmr":1780,"tdee":2759}` | pass |
| default activity | activity omitted | same as moderate | `{"bmr":1780,"tdee":2759}` | pass |
| female sedentary | 80/180/30 female sedentary | BMR 1614, TDEE 1937 | `{"bmr":1614,"tdee":1937}` | pass |
| male sedentary | activity sedentary | 2136 | `{"bmr":1780,"tdee":2136}` | pass |
| male light | activity light | 2448 | `{"bmr":1780,"tdee":2448}` | pass |
| male active | activity active | 3071 | `{"bmr":1780,"tdee":3071}` | pass |
| male very_active | activity very_active | 3382 | `{"bmr":1780,"tdee":3382}` | pass |
| age 0 | age 0 | validation error | `Too small: expected number to be >0` (path `age`) | pass |
| negative age | age -5 | validation error | `Too small: expected number to be >0` (path `age`) | pass |
| float age | age 30.5 | validation error | `Invalid input: expected int, received number` (path `age`) | pass |
| bad sex | sex "other" | validation error | `Invalid option: expected one of "male"|"female"` | pass |
| bad activity | activity "extreme" | validation error | `Invalid option: expected one of "sedentary"|"light"|"moderate"|"active"|"very_active"` | pass |
| max safe age | age 9007199254740991 | large negative or guard | `{"bmr":-45035996273703016,"tdee":-69805794224239680}` (negative BMR/TDEE) | fail (schema allows it; physiologically impossible output) |

Verdict: **working** (all documented behavior correct). Minor defect: no upper bound on age, so absurd input returns negative BMR/TDEE instead of an error.

Reproduce the age bug:
```js
await tools["mcp-of-anything"].run({ tool: "tdee", args: { weight_kg: 80, height_cm: 180, age: 9007199254740991, sex: "male", activity: "moderate" } })
// => { bmr: -45035996273703016, tdee: -69805794224239680 }
```

## currency_convert

Schema: `{ amount?: number >0 (default 1), from: string length 3, to: string length 3 }`. Uses Frankfurter (ECB) rates.

| case | input | expected | actual | pass/fail |
|---|---|---|---|---|
| USD to EUR 10 | `{from:"USD",to:"EUR",amount:10}` | rate * 10 | `{"amount":10,"from":"USD","to":"EUR","rate":0.92421,"converted":9.24}` | pass |
| default amount | `{from:"USD",to:"EUR"}` | amount 1 | `{"amount":1,...,"converted":0.92}` | pass |
| same currency | `{from:"USD",to:"USD",amount:10}` | 10 USD (rate 1) | error `exchange-rate request failed: 422` | fail |
| same currency | `{from:"EUR",to:"EUR",amount:5}` | 5 EUR | error `exchange-rate request failed: 422` | fail |
| invalid currency | `{from:"XXX",to:"EUR",amount:10}` | clear error | `exchange-rate request failed: 404` | pass (works, error is opaque) |
| invalid target | `{from:"USD",to:"XXX",amount:10}` | clear error | `exchange-rate request failed: 404` | pass (opaque) |
| lowercase | `{from:"usd",to:"eur",amount:10}` | same as uppercase | `{"amount":10,"from":"USD","to":"EUR","rate":0.92421,"converted":9.24}` | pass |
| zero amount | amount 0 | validation error | `Too small: expected number to be >0` (path `amount`) | pass |
| short code | `{from:"US",...}` | validation error | `Too small: expected string to have exactly 3 characters` (path `from`) | pass |
| 4-char code | `from:"EURO"` | validation error | `Too big: expected string to have exactly 3 characters` (path `from`) | pass |
| unicode length | `from:"€"` | validation error | `Too small: expected string to have exactly 3 characters` (path `from`) | pass |
| unicode 3 chars | `from:"€€€"` | clear error | `exchange-rate request failed: 404` | pass (opaque) |
| amount string | amount "10" | validation error | `Invalid input: expected number, received string` (path `amount`) | pass |
| huge amount | amount 1e12 | finite converted | `{"amount":1000000000000,...,"converted":924210000000}` | pass |
| extra property | `{...,foo:"bar"}` | ignored/rejected | converted normally, foo ignored | fail (minor, same additionalProperties gap) |
| GBP to JPY 100 | `{from:"GBP",to:"JPY",amount:100}` | ~20887 | `{"amount":100,"from":"GBP","to":"JPY","rate":208.87,"converted":20887}` | pass |

Verdict: **partially working**. Same-currency conversion (`USD`→`USD`, `EUR`→`EUR`) fails with a 422 from the upstream API instead of returning the amount unchanged with rate 1.

Exact reproduction:
```js
await tools["mcp-of-anything"].run({ tool: "currency_convert", args: { from: "USD", to: "USD", amount: 10 } })
// throws: exchange-rate request failed: 422
```
Root cause visible in `packages/catalog/src/tools/finance.ts`: it always calls `/latest?base=USD&symbols=USD`; the upstream rejects base == symbol. A `source === target` short-circuit returning rate 1 is missing.

## dns_lookup

Schema: `{ name: string minLength 1, type: A|AAAA|MX|TXT|NS|CNAME|PTR (default "A") }`. Raw DoH JSON from cloudflare-dns.com is returned.

| case | input | expected | actual | pass/fail |
|---|---|---|---|---|
| A | example.com A | answers | Status 0, 2 A answers (172.66.147.243, 104.20.23.154) | pass |
| MX | example.com MX | answers | Status 0, `0 .` | pass |
| TXT | example.com TXT | answers | Status 0, `"v=spf1 -all"`, `"_k2n1y4vw3qtb4skdx9e7dxt97qrmmq9"` | pass |
| NS | example.com NS | answers | Status 0, hera/elliott.ns.cloudflare.com. | pass |
| AAAA | example.com AAAA | answers | Status 0, 2606:4700:10::6814:179a, ::ac42:93f3 | pass |
| CNAME | www.example.com CNAME | no CNAME (flattened) | Status 0, no Answer, Authority SOA | pass |
| PTR | 8.8.8.8.in-addr.arpa PTR | dns.google. | Status 0, Answer `dns.google.` | pass |
| default type | `{name:"example.com"}` | A lookup | Status 0, A answers | pass |
| nonexistent domain | definitely-not-a-real-domain-xyz123.com A | NXDOMAIN | `{"Status":3,...,"Authority":[{"name":"com","type":6,...}]}` (no error thrown) | pass |
| nonexistent domain MX | same, MX | NXDOMAIN | Status 3 | pass |
| empty name | name "" | validation error | `Too small: expected string to have >=1 characters` (path `name`) | pass |
| bad type | type "SRV" | validation error | `Invalid option: expected one of "A"|"AAAA"|"MX"|"TXT"|"NS"|"CNAME"|"PTR"` | pass |
| unicode name | münich.de A | IDNA or clear error | `dns lookup failed: 400` | pass (opaque error; no IDNA conversion) |
| garbage name | "not a domain !!" A | NXDOMAIN or error | Status 3 (NXDOMAIN) | pass |

Verdict: **working**. No functional bug. Note: errors are opaque status codes ("dns lookup failed: 400") and the raw DoH JSON (RFC 1035 field names like `Status`, `TTL`) is returned unmodeled; NXDOMAIN is a successful result with `Status: 3`, not an error, which is correct DoH semantics but worth documenting.

## Meta-tool observations (context for the above)

- `run` without `args` defaults to `{}` and works.
- Unknown tool: `run({tool:"nosuch_tool"})` => `unknown tool: nosuch_tool`; same for `describe`.
- `search` limit bounds enforced by harness: limit 0 => "Expected a value greater than or equal to 1"; limit 51 => "Expected a value less than or equal to 50"; empty query => "Expected a value with a length of at least 1".
- `execute` propagates catalog validation errors as `sandbox error: [...]`; an uncaught catalog runtime error (e.g. the USD→USD 422) crashed the Worker with **Cloudflare Error 1102 (Worker exceeded resource limits, HTTP 503)**, twice reproducibly, instead of returning the error to the sandbox. A try/catch inside the sandbox code did not help because the Worker itself was terminated.

Exec repro:
```js
await tools["mcp-of-anything"].execute({ code: 'return await tools.currency_convert({ from: "USD", to: "USD", amount: 10 });' })
// => MCP tool "execute" ... failed: Error POSTing to endpoint: {"title":"Error 1102: Worker exceeded resource limits","status":503, ...}
```

## Summary

| tool | verdict | pass | fail |
|---|---|---|---|
| platform_limits | working | 7 | 0 |
| bmi | working | 14 | 2 (minor) |
| tdee | working | 12 | 1 (minor) |
| currency_convert | partially working | 12 | 3 (same-currency bug; 2 minor) |
| dns_lookup | working | 14 | 0 |

Primary bug: `currency_convert` fails for identical source and target currencies (422). Secondary: `execute` turns an uncaught catalog error into a Worker 1102 crash; validation gaps for extra properties and unbounded age/weight.
