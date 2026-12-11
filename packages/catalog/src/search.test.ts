import { describe, expect, test } from 'bun:test';
import { TOOLS } from './registry';
import { searchTools } from './search';

describe('searchTools', () => {
  test('ranks a name match first', () => {
    const hits = searchTools('dns', TOOLS);
    expect(hits[0]?.name).toBe('dns_lookup');
  });

  test('matches summary words', () => {
    const hits = searchTools('base64', TOOLS);
    const names = hits.map((hit) => hit.name);
    expect(names).toContain('base64_encode');
    expect(names).toContain('base64_decode');
  });

  test('returns nothing for an unknown term', () => {
    expect(searchTools('xyzzy', TOOLS)).toHaveLength(0);
  });
});
