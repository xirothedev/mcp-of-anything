# DESIGN.md - console design contract

The console is the human face of the hub: where a tenant enables tool groups, manages API keys, watches usage and approves OAuth clients.

## Reference

Cloned from **Attio** (dense data console: quiet typography, compact tables, thin borders, one accent) with **Remote** patterns for settings and consent screens. Mobbin source:
- Attio screens: https://mobbin.com/apps/attio-web-f8618f57-3608-4752-9643-94b510d99b43/892acdf2-7578-4df0-aea7-1ffed421dae6/screens
- Remote screens: https://mobbin.com/apps/remote-web-30913916-531c-431d-af56-79020597ddbc/5a491cdf-2cc3-4469-b475-875778c8f6b5/screens

## Aesthetic

Calm, dense, keyboard-first. White surfaces on a warm off-white canvas, a single blue accent, no gradients or decorative shadows. Data is the decoration.

## Tokens (@theme in apps/console/src/index.css)

| Token | Value | Role |
| --- | --- | --- |
| --color-bg | #fbfbfa | canvas |
| --color-surface | #ffffff | cards, sidebar |
| --color-ink | #1f2328 | primary text |
| --color-muted | #6b7280 | secondary text |
| --color-line | #e5e7eb | borders, dividers |
| --color-accent | #2563eb | primary actions, active nav |
| --color-accent-strong | #1d4ed8 | hover |
| --color-ok | #16a34a | enabled, healthy |
| --color-warn | #d97706 | quotas, testing |
| --color-danger | #dc2626 | destructive |

Rules: never a raw hex or arbitrary px value in a component; use token utilities (bg-surface, text-muted, border-line).

## Layout

- Fixed left sidebar (224px): product mark, nav (Overview, Tools, Tool Groups, API Keys, Consent preview), tenant footer.
- Main area: sticky header row (page title, actions) above a scrollable content column, max-width 1100px.
- Responsive: below 768px the sidebar collapses to a top bar; tables scroll horizontally.

## Components

- **Button** (cva): primary (solid accent), secondary (bordered), ghost. Sizes sm/md.
- **Badge**: neutral, ok, warn, accent - used for tool group, availability (free/paid) and tier.
- **Card**: surface, border-line, rounded-lg, no shadow.
- **Input**: bordered, focus ring accent, aria-invalid styling.
- **Switch**: 32x18 track, aria-checked, ok when on.
- **Table**: header row text-xs uppercase muted, rows border-b line, hover bg-bg.

## Copy

- Sentence case everywhere; no exclamation marks.
- Actions name their object: "Create API key", "Enable group".
- Empty states say what will appear: "No API keys yet."

## File rules

One screen per file under src/pages, primitives in src/components/ui.tsx, mock data in src/data.ts. Split past 250 lines.
