import { describe, expect, test } from 'bun:test';
import { findTool } from '../registry';

async function run(name: string, input: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error('missing tool ' + name);
  return tool.run(input);
}

async function strip(markdown: string): Promise<string> {
  return (await run('strip_markdown', { markdown })) as string;
}

describe('strip_markdown', () => {
  test('removes heading markers', async () => {
    expect(await strip('# Hello\n## Sub\n### H3')).toBe('Hello\nSub\nH3');
  });

  test('removes bold and italic markers', async () => {
    expect(await strip('**bold** and *italic* and _under_ and __double__')).toBe(
      'bold and italic and under and double',
    );
  });

  test('keeps link text and drops the url', async () => {
    expect(await strip('[OpenAI](https://openai.com) and <https://auto.link>')).toBe(
      'OpenAI and <https://auto.link>',
    );
  });

  test('keeps image alt text', async () => {
    expect(await strip('![alt text](./img.png)')).toBe('alt text');
  });

  test('unwraps inline code', async () => {
    expect(await strip('Use `npm install` now.')).toBe('Use npm install now.');
  });

  test('removes blockquote markers', async () => {
    expect(await strip('> quoted line\n> second')).toBe('quoted line\nsecond');
  });

  test('removes list markers', async () => {
    expect(await strip('- item a\n- item b\n\n1. one\n2. two')).toBe('item a\nitem b\n\none\ntwo');
  });

  test('removes horizontal rules', async () => {
    // The rule line becomes an empty line, so the surrounding blank lines stay.
    expect(await strip('before\n\n---\n\nafter')).toBe('before\n\n\n\nafter');
  });

  test('returns an empty string for empty input', async () => {
    expect(await strip('')).toBe('');
  });

  test('leaves plain text alone', async () => {
    expect(await strip('no markup here')).toBe('no markup here');
  });

  test('keeps underscores inside identifiers', async () => {
    expect(await strip('some_var_name')).toBe('some_var_name');
  });

  test('strips dunder emphasis at word boundaries', async () => {
    expect(await strip('some_var_name and __init__')).toBe('some_var_name and init');
  });

  test('keeps intraword underscores inside emphasized words', async () => {
    expect(await strip('_snake_case_')).toBe('snake_case');
  });

  test('honors backslash escapes', async () => {
    expect(await strip('\\*not italic\\*')).toBe('*not italic*');
  });

  test('honors escaped backticks', async () => {
    expect(await strip('\\`not code\\`')).toBe('`not code`');
  });

  test('preserves fenced code content verbatim', async () => {
    const markdown = ['```js', 'const x = **1**; // _not italic_', '```'].join('\n');
    expect(await strip(markdown)).toBe('const x = **1**; // _not italic_');
  });

  test('preserves escapes inside fenced code', async () => {
    const markdown = ['~~~', '\\*raw\\*', '~~~'].join('\n');
    expect(await strip(markdown)).toBe('\\*raw\\*');
  });

  test('preserves fenced code even when the fence is unclosed', async () => {
    expect(await strip('```\ncode line')).toBe('code line');
  });

  test('keeps a heading marker without a space', async () => {
    expect(await strip('#NoSpace heading')).toBe('#NoSpace heading');
  });

  test('keeps CRLF line endings', async () => {
    expect(await strip('# H\r\n\r\ntext **b**')).toBe('H\r\n\r\ntext b');
  });

  test('handles unicode text', async () => {
    expect(await strip('# Título 😀\n\n**negrito** café')).toBe('Título 😀\n\nnegrito café');
  });
});

describe('word_count', () => {
  test('counts words, characters, lines and sentences', async () => {
    expect(
      await run('word_count', { text: 'The quick brown fox jumps over the lazy dog.' }),
    ).toEqual({
      words: 9,
      characters: 44,
      lines: 1,
      sentences: 1,
    });
  });

  test('counts an empty string as one line', async () => {
    expect(await run('word_count', { text: '' })).toEqual({
      words: 0,
      characters: 0,
      lines: 1,
      sentences: 0,
    });
  });
});
