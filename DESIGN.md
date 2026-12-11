# DESIGN.md - console design contract

Status: stub, filled as the console takes shape.

## Direction

The console is a developer tool: dense, quiet, keyboard-first. It lists tool groups, API keys, usage, and OAuth consent.

## Stack

Vite + React, Tailwind v4 utilities only - no hand-written CSS files and no inline style objects. shadcn/ui primitives and the cn helper arrive with the first real screens. Icons use lucide-react once the shared UI vocabulary exists.

## Principles

- One screen, one file; split past 250 formatted lines.
- Domain-role filenames (tool-group-page.tsx), never step numbers.
- Colors and dimensions come from @theme tokens once tokens.css exists.
