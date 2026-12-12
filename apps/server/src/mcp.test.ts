import { beforeAll, describe, expect, test } from 'bun:test';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import variant from '@jitl/quickjs-ng-wasmfile-release-sync';
import { newQuickJSWASMModuleFromVariant, type QuickJSWASMModule } from 'quickjs-emscripten-core';
import { createMcpServer, type McpServerOptions } from './mcp';

let QuickJS: QuickJSWASMModule;

beforeAll(async () => {
  QuickJS = await newQuickJSWASMModuleFromVariant(variant);
});

async function connect(options: McpServerOptions = {}) {
  const server = createMcpServer({ loadQuickJS: async () => QuickJS, ...options });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: 'test', version: '0.0.0' });
  await client.connect(clientTransport);
  return client;
}

function firstText(result: Awaited<ReturnType<Client['callTool']>>): string {
  const content = result.content;
  if (!Array.isArray(content) || content.length === 0) throw new Error('empty result');
  const block = content[0];
  if (!block || block.type !== 'text') throw new Error('not text');
  return block.text;
}

function firstJson(result: Awaited<ReturnType<Client['callTool']>>): unknown {
  return JSON.parse(firstText(result));
}

async function execute(code: string, options?: McpServerOptions) {
  const client = await connect(options);
  try {
    return await client.callTool({ name: 'execute', arguments: { code } });
  } finally {
    await client.close();
  }
}

describe('mcp server', () => {
  test('lists the four meta-tools', async () => {
    const client = await connect();
    const listed = await client.listTools();
    expect(listed.tools.map((tool) => tool.name)).toEqual(['search', 'describe', 'run', 'execute']);
    await client.close();
  });

  test('search finds tools by query', async () => {
    const client = await connect();
    const hits = firstJson(
      await client.callTool({ name: 'search', arguments: { query: 'base64' } }),
    ) as Array<{ name: string }>;
    expect(hits.map((hit) => hit.name)).toContain('base64_encode');
    await client.close();
  });

  test('describe returns a schema', async () => {
    const client = await connect();
    const described = firstJson(
      await client.callTool({ name: 'describe', arguments: { tool: 'bmi' } }),
    ) as { inputSchema?: unknown };
    expect(described.inputSchema).toBeDefined();
    await client.close();
  });

  test('describe rejects an unknown tool', async () => {
    const client = await connect();
    const result = await client.callTool({ name: 'describe', arguments: { tool: 'nope' } });
    expect(result.isError).toBe(true);
    await client.close();
  });

  test('run calls a catalog tool', async () => {
    const client = await connect();
    const value = firstJson(
      await client.callTool({
        name: 'run',
        arguments: { tool: 'bmi', args: { weight_kg: 70, height_cm: 175 } },
      }),
    ) as { bmi: number; category: string };
    expect(value.bmi).toBe(22.9);
    expect(value.category).toBe('normal');
    await client.close();
  });

  // Regression: extra arguments were silently stripped by the tool's z.object schema.
  test('run rejects an extra argument', async () => {
    const client = await connect();
    const result = await client.callTool({
      name: 'run',
      arguments: { tool: 'bmi', args: { weight_kg: 70, height_cm: 175, extra: 1 } },
    });
    expect(result.isError).toBe(true);
    expect(firstText(result)).toContain('extra');
    await client.close();
  });

  // Regression: a defaulted field (hash.algorithm) was listed as required.
  test('describe marks a defaulted field as optional', async () => {
    const client = await connect();
    const described = firstJson(
      await client.callTool({ name: 'describe', arguments: { tool: 'hash' } }),
    ) as { inputSchema: { required?: string[] } };
    expect(described.inputSchema.required).toEqual(['text']);
    await client.close();
  });

  // Regression: an empty-string tool result was indistinguishable from null.
  test('run keeps an empty string result distinguishable from null', async () => {
    const client = await connect();
    const result = await client.callTool({
      name: 'run',
      arguments: { tool: 'strip_markdown', args: { markdown: '' } },
    });
    expect(firstText(result)).toBe('""');
    expect(firstJson(result)).toBe('');
    await client.close();
  });
});

describe('execute results', () => {
  // Regression: a primitive result used to reach the client as bare text ("3"),
  // so a number and the string "3" were indistinguishable.
  test('a numeric result is JSON text', async () => {
    expect(firstText(await execute('return 1 + 2'))).toBe('3');
  });

  test('a string result stays a JSON string', async () => {
    expect(firstText(await execute('return "abc"'))).toBe('"abc"');
  });

  // Regression: an empty string was rendered as null instead of the JSON text "".
  test('an empty string result stays distinguishable from null', async () => {
    expect(firstText(await execute('return ""'))).toBe('""');
    expect(firstJson(await execute('return ""'))).toBe('');
  });

  test('a boolean result stays JSON', async () => {
    expect(firstText(await execute('return true'))).toBe('true');
  });

  test('a null result stays JSON', async () => {
    expect(firstText(await execute('return null'))).toBe('null');
  });

  test('an object result is JSON', async () => {
    expect(firstText(await execute('return { x: 1 }'))).toBe('{"x":1}');
  });

  // Regression: an undefined return produced a content block with text: undefined,
  // which the client rejects as an invalid tools/call result.
  test('an undefined result becomes null', async () => {
    expect(firstText(await execute('return undefined;'))).toBe('null');
  });

  test('code with no return becomes null', async () => {
    expect(firstText(await execute('1 + 2'))).toBe('null');
  });

  // Regression: an uncaught tool error crashed the Worker (Cloudflare 1102)
  // instead of coming back as a structured isError result.
  test('an unknown tool returns an isError result', async () => {
    const result = await execute('return tools.nope({});');
    expect(result.isError).toBe(true);
    expect(firstText(result)).toBe('sandbox error: unknown tool: nope');
  });

  test('a catalog tool that throws returns an isError result, not a crash', async () => {
    const result = await execute('return await tools.jwt_decode({ token: "not-a-jwt" });');
    expect(result.isError).toBe(true);
    // Prefix only: the catalog's message details may change independently of this test.
    expect(firstText(result)).toStartWith('sandbox error: not a JWT');
  });

  test('a thrown error returns an isError result', async () => {
    const result = await execute('throw new Error("boom");');
    expect(result.isError).toBe(true);
    expect(firstText(result)).toBe('sandbox error: boom');
  });

  // Regression: an endless loop was killed by the platform (503 / error 1102)
  // instead of the sandbox interrupt.
  test('an endless loop returns a timeout error, not a hang', async () => {
    const started = Date.now();
    const result = await execute('while (true) {}', {
      sandboxOptions: { sliceBudgetMs: 10, totalBudgetMs: 20 },
    });
    expect(result.isError).toBe(true);
    expect(firstText(result)).toBe('sandbox timed out after 20 ms of CPU');
    expect(Date.now() - started).toBeLessThan(5000);
  });
});
