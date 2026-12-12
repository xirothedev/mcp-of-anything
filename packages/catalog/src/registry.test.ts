import { describe, expect, test } from 'bun:test';
import { z } from 'zod';
import { describeTool, findTool } from './registry';
import { defineTool } from './types';

describe('defineTool', () => {
  const echo = defineTool({
    name: 'echo',
    group: 'text',
    summary: 'Echo text.',
    availability: 'free',
    input: z.object({ text: z.string() }),
    run: ({ text }) => text,
  });

  test('accepts valid input', async () => {
    expect(await echo.run({ text: 'a' })).toBe('a');
  });

  // Regression: z.object() stripped unknown keys, so a typo was silently ignored.
  test('rejects an extra key and names it', async () => {
    await expect(echo.run({ text: 'a', extra: true })).rejects.toThrow(/extra/);
  });
});

describe('registry', () => {
  // Regression: a catalog tool used to accept (and drop) arguments outside its schema.
  test('a catalog tool rejects an extra key', async () => {
    const hash = findTool('hash');
    expect(hash).toBeDefined();
    await expect(hash?.run({ text: 'abc', extra: true })).rejects.toThrow(/extra/);
  });

  // Regression: a defaulted field was listed as required in the described schema.
  test('describeTool lists a defaulted field as optional', () => {
    const described = describeTool('hash');
    const schema = described?.inputSchema as {
      properties?: Record<string, unknown>;
      required?: string[];
    };
    expect(schema.properties).toHaveProperty('algorithm');
    expect(schema.required).toEqual(['text']);
  });

  test('describeTool returns undefined for an unknown tool', () => {
    expect(describeTool('nope')).toBeUndefined();
  });
});
