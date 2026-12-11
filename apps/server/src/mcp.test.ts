import { describe, expect, test } from 'bun:test';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { createMcpServer } from './mcp';

async function connect() {
  const server = createMcpServer();
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: 'test', version: '0.0.0' });
  await client.connect(clientTransport);
  return client;
}

function firstText(result: Awaited<ReturnType<Client['callTool']>>): unknown {
  const content = result.content;
  if (!Array.isArray(content) || content.length === 0) throw new Error('empty result');
  const block = content[0];
  if (!block || block.type !== 'text') throw new Error('not text');
  return JSON.parse(block.text);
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
    const hits = firstText(
      await client.callTool({ name: 'search', arguments: { query: 'base64' } }),
    ) as Array<{ name: string }>;
    expect(hits.map((hit) => hit.name)).toContain('base64_encode');
    await client.close();
  });

  test('describe returns a schema', async () => {
    const client = await connect();
    const described = firstText(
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
    const value = firstText(
      await client.callTool({
        name: 'run',
        arguments: { tool: 'bmi', args: { weight_kg: 70, height_cm: 175 } },
      }),
    ) as { bmi: number; category: string };
    expect(value.bmi).toBe(22.9);
    expect(value.category).toBe('normal');
    await client.close();
  });
});
