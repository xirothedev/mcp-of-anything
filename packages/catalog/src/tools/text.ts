import { z } from 'zod';
import { defineTool, type ToolDefinition } from '../types';

function stripMarkdown(value: string): string {
  return value
    .replace(/^```.*$/gm, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[*_~]{1,3}([^*_~]+)[*_~]{1,3}/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^-{3,}$/gm, '')
    .trim();
}

export const textTools: ToolDefinition[] = [
  defineTool({
    name: 'strip_markdown',
    group: 'text',
    summary: 'Remove markdown syntax and keep the plain text.',
    availability: 'free',
    input: z.object({ markdown: z.string() }),
    run: ({ markdown }) => stripMarkdown(markdown),
  }),
  defineTool({
    name: 'word_count',
    group: 'text',
    summary: 'Count words, characters, lines and sentences of a text.',
    availability: 'free',
    input: z.object({ text: z.string() }),
    run: ({ text }) => ({
      words: text.split(/\s+/).filter(Boolean).length,
      characters: text.length,
      lines: text.split('\n').length,
      sentences: text.split(/[.!?]+\s/).filter((part) => part.trim().length > 0).length,
    }),
  }),
];
