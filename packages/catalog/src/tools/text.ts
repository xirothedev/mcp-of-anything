import { z } from 'zod';
import { defineTool, type ToolDefinition } from '../types';

const ESCAPABLE = new Set('!"#$%&\'()*+,-./:;<=>?@[\\]^`{|}~');
const WORD_CHARACTER = /[\p{L}\p{N}_]/u;

function isWordCharacter(character: string | undefined): boolean {
  return character !== undefined && WORD_CHARACTER.test(character);
}

function countRun(text: string, start: number, character: string): number {
  let length = 0;
  while (text[start + length] === character) length += 1;
  return length;
}

function matchLink(text: string, start: number): { label: string; end: number } | null {
  let depth = 0;
  let index = start;
  for (; index < text.length; index += 1) {
    const character = text[index];
    if (character === '\\') {
      index += 1;
    } else if (character === '[') {
      depth += 1;
    } else if (character === ']') {
      depth -= 1;
      if (depth === 0) break;
    }
  }
  if (text[index] !== ']' || text[index + 1] !== '(') return null;
  let parentheses = 0;
  let end = index + 1;
  for (; end < text.length; end += 1) {
    const character = text[end];
    if (character === '(') parentheses += 1;
    else if (character === ')') {
      parentheses -= 1;
      if (parentheses === 0) break;
    }
  }
  if (end >= text.length) return null;
  return { label: text.slice(start + 1, index), end: end + 1 };
}

function findCodeClose(text: string, from: number, length: number): number {
  let index = from;
  while (index < text.length) {
    if (text[index] !== '`') {
      index += 1;
      continue;
    }
    const run = countRun(text, index, '`');
    if (run === length) return index;
    index += run;
  }
  return -1;
}

function findEmphasisClose(text: string, from: number, marker: string, length: number): number {
  for (let index = from; index < text.length; index += 1) {
    if (text[index] === '\\') {
      index += 1;
      continue;
    }
    if (text[index] !== marker) continue;
    const run = countRun(text, index, marker);
    if (run < length || (marker === '_' && isWordCharacter(text[index + run]))) {
      index += run - 1;
      continue;
    }
    return index;
  }
  return -1;
}

function stripInline(text: string): string {
  let output = '';
  let index = 0;
  while (index < text.length) {
    const character = text[index]!;
    if (character === '\\' && index + 1 < text.length && ESCAPABLE.has(text[index + 1]!)) {
      output += text[index + 1];
      index += 2;
      continue;
    }
    if (character === '`') {
      const run = countRun(text, index, '`');
      const close = findCodeClose(text, index + run, run);
      if (close === -1) {
        output += text.slice(index, index + run);
        index += run;
      } else {
        output += text.slice(index + run, close);
        index = close + run;
      }
      continue;
    }
    if (character === '!' && text[index + 1] === '[') {
      const image = matchLink(text, index + 1);
      if (image) {
        output += stripInline(image.label);
        index = image.end;
        continue;
      }
    }
    if (character === '[') {
      const link = matchLink(text, index);
      if (link) {
        output += stripInline(link.label);
        index = link.end;
        continue;
      }
    }
    if (character === '*' || character === '_' || character === '~') {
      const run = Math.min(countRun(text, index, character), 3);
      const canOpen = character !== '_' || !isWordCharacter(text[index - 1]);
      if (canOpen) {
        const close = findEmphasisClose(text, index + run, character, run);
        if (close !== -1) {
          output += stripInline(text.slice(index + run, close));
          index = close + run;
          continue;
        }
      }
    }
    output += character;
    index += 1;
  }
  return output;
}

const FENCE_OPEN = /^\s{0,3}(`{3,}|~{3,})/;
const FENCE_CLOSE = /^\s{0,3}(`{3,}|~{3,})\s*$/;
const HEADING = /^#{1,6}\s+/;
const BLOCKQUOTE = /^\s*>\s?/;
const BULLET_LIST = /^\s*[-*+]\s+/;
const ORDERED_LIST = /^\s*\d+\.\s+/;
const HORIZONTAL_RULE = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/;

function stripMarkdown(value: string): string {
  const output: string[] = [];
  let fence: { character: string; length: number } | null = null;
  for (const line of value.split('\n')) {
    if (fence) {
      const close = FENCE_CLOSE.exec(line);
      if (close && close[1]![0] === fence.character && close[1]!.length >= fence.length) {
        fence = null;
      } else {
        output.push(line);
      }
      continue;
    }
    const open = FENCE_OPEN.exec(line);
    if (open) {
      fence = { character: open[1]![0]!, length: open[1]!.length };
      continue;
    }
    const block = line
      .replace(HEADING, '')
      .replace(BLOCKQUOTE, '')
      .replace(BULLET_LIST, '')
      .replace(ORDERED_LIST, '');
    if (HORIZONTAL_RULE.test(block)) {
      output.push(line.endsWith('\r') ? '\r' : '');
      continue;
    }
    output.push(stripInline(block));
  }
  return output.join('\n').trim();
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
