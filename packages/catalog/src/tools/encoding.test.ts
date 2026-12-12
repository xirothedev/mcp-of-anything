import { describe, expect, test } from 'bun:test';
import { findTool } from '../registry';

async function run(name: string, input: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error('missing tool ' + name);
  return tool.run(input);
}

function segment(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function jwt(payload: unknown, header: unknown = { alg: 'HS256', typ: 'JWT' }): string {
  return segment(header) + '.' + segment(payload) + '.' + segment({ sig: 'test' });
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
});

describe('jwt_decode', () => {
  test('decodes an unpadded base64url token with a future exp as not expired', async () => {
    const header = { alg: 'HS256', typ: 'JWT' };
    const payload = { sub: 'tenant-1', exp: Math.floor(Date.now() / 1000) + 3600 };
    const result = (await run('jwt_decode', { token: jwt(payload, header) })) as {
      header: unknown;
      payload: unknown;
      expired: boolean;
    };
    expect(result.header).toEqual(header);
    expect(result.payload).toEqual(payload);
    expect(result.expired).toBe(false);
  });

  test('reports an expired token as expired', async () => {
    const result = (await run('jwt_decode', { token: jwt({ sub: 'tenant-1', exp: 1 }) })) as {
      expired: boolean;
    };
    expect(result.expired).toBe(true);
  });

  test('rejects a 2-segment token', async () => {
    const token = segment({ alg: 'HS256' }) + '.' + segment({ sub: 'tenant-1' });
    await expect(run('jwt_decode', { token })).rejects.toThrow(/3 segments/);
  });

  test('rejects a 4-segment token', async () => {
    const token = jwt({ sub: 'tenant-1' }) + '.' + segment({ extra: true });
    await expect(run('jwt_decode', { token })).rejects.toThrow(/3 segments/);
  });

  test('rejects garbage that is not a JWT', async () => {
    await expect(run('jwt_decode', { token: 'not-a-jwt' })).rejects.toThrow(/not a JWT/);
    await expect(run('jwt_decode', { token: 'aaa.bbb.ccc' })).rejects.toThrow(/not valid JSON/);
  });

  test('treats a string exp as expired (non-numeric exp is malformed, so fail closed)', async () => {
    const result = (await run('jwt_decode', { token: jwt({ exp: '1700000000' }) })) as {
      expired: boolean;
    };
    expect(result.expired).toBe(true);
  });

  test('reports a token without exp as not expired', async () => {
    const result = (await run('jwt_decode', { token: jwt({ sub: 'tenant-1' }) })) as {
      expired: boolean;
    };
    expect(result.expired).toBe(false);
  });
});
