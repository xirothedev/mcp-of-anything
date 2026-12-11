# Storage: R2 for artifacts, KV for OAuth and cache, D1 for tenants

R2 holds generated artifacts (converted documents, QR images, media outputs) served back through the Worker. KV holds the OAuth provider state, which workers-oauth-provider requires, plus short-lived lookup caches with TTL. D1 holds tenants, hashed API keys, console sessions, tool-group configuration, and usage counters. We rejected a single store for everything: KV has no queries and D1 has no TTL, and OAuth state must live where the provider expects it.
