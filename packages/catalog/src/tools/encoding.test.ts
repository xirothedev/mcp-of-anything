import { describe, expect, test } from 'bun:test';
import { findTool } from '../registry';

async function run(name: string, input: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error('missing tool ' + name);
  return tool.run(input);
}

describe('encoding tools', () => {
  test('base64 round-trips unicode text', async () => {
    const encoded = await run('base64_encode', { text: 'Xin chào, mcp-of-anything!' });
    expect(typeof encoded).toBe('string');
    const decoded = await run('base64_decode', { text: encoded });
    expect(decoded).toBe('Xin chào, mcp-of-anything!');
  });

  test('sha256 matches the known vector for "abc"', async () => {
    const digest = await run('hash', { text: 'abc', algorithm: 'sha256' });
    expect(digest).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  test('url_encode percent-encodes reserved characters', async () => {
    expect(await run('url_encode', { text: 'a b&c=d' })).toBe('a%20b%26c%3Dd');
  });

  test('jwt_decode reports expiry', async () => {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = btoa(JSON.stringify({ sub: 'tenant-1', exp: 1 }));
    const result = (await run('jwt_decode', { token: header + '.' + payload + '.' })) as {
      expired: boolean;
    };
    expect(result.expired).toBe(true);
  });
});
