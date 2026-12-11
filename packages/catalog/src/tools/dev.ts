import { z } from 'zod';
import { defineTool, type ToolDefinition } from '../types';

const MAX_TEXT = 100_000;
const MAX_MATCHES = 200;

export const devTools: ToolDefinition[] = [
  defineTool({
    name: 'regex_test',
    group: 'dev',
    summary:
      'Run a regular expression against text and list matches, groups and an optional replacement.',
    availability: 'free',
    input: z.object({
      pattern: z.string(),
      flags: z.string().default('g'),
      text: z.string().max(MAX_TEXT),
      replacement: z.string().optional(),
    }),
    run: ({ pattern, flags, text, replacement }) => {
      const globalFlags = flags.includes('g') ? flags : flags + 'g';
      const regex = new RegExp(pattern, globalFlags);
      const matches: Array<{ match: string; groups: string[]; index: number }> = [];
      for (const found of text.matchAll(regex)) {
        matches.push({
          match: found[0],
          groups: found.slice(1).map(String),
          index: found.index ?? 0,
        });
        if (matches.length >= MAX_MATCHES) break;
      }
      return {
        count: matches.length,
        matches,
        replaced: replacement === undefined ? undefined : text.replace(regex, replacement),
      };
    },
  }),
  defineTool({
    name: 'json_format',
    group: 'dev',
    summary: 'Validate and pretty-print (or minify) a JSON string.',
    availability: 'free',
    input: z.object({ json: z.string(), indent: z.number().int().min(0).max(8).default(2) }),
    run: ({ json, indent }) => JSON.stringify(JSON.parse(json), null, indent),
  }),
];
