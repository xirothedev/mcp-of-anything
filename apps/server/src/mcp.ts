import { McpServer } from '@modelcontextprotocol/server';
import { TOOLS, describeTool, findTool, searchTools } from '@mcp-of-anything/catalog';
import { z } from 'zod';
import { createSandbox, type SandboxOptions, type ToolDispatcher } from './sandbox';
import type { QuickJSWASMModule } from 'quickjs-emscripten-core';

// Exposed for tests: the wasm import in ./quickjs is Worker-only, so tests inject a module.
export type QuickJSLoader = () => Promise<QuickJSWASMModule>;

async function loadWorkerQuickJS(): Promise<QuickJSWASMModule> {
  const { getQuickJS } = await import('./quickjs');
  return getQuickJS();
}

const SANDBOX_OPTIONS: SandboxOptions = { maxToolCalls: 25 };

function textResult(value: unknown) {
  // JSON text keeps values distinguishable for the client: 3 vs "3", "" vs null.
  const text =
    value === undefined ? 'null' : value === '' ? '""' : (JSON.stringify(value) ?? 'null');
  return { content: [{ type: 'text' as const, text }] };
}

function errorResult(message: string) {
  // Errors stay plain text: a message is already unambiguous.
  return { isError: true, content: [{ type: 'text' as const, text: message }] };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export interface McpServerOptions {
  loadQuickJS?: QuickJSLoader;
  sandboxOptions?: SandboxOptions;
}

export function createMcpServer(options: McpServerOptions = {}): McpServer {
  const loadQuickJS = options.loadQuickJS ?? loadWorkerQuickJS;
  const sandboxOptions = options.sandboxOptions ?? SANDBOX_OPTIONS;
  const server = new McpServer({ name: 'mcp-of-anything', version: '0.0.0' });

  server.registerTool(
    'search',
    {
      description: 'Find tools in the catalog by name, summary or group.',
      inputSchema: z.object({
        query: z.string().min(1).max(500),
        limit: z.number().int().min(1).max(50).optional(),
      }),
    },
    async ({ query, limit }) => textResult(searchTools(query, TOOLS, limit)),
  );

  server.registerTool(
    'describe',
    {
      description: 'Return one tool: group, summary and input JSON schema.',
      inputSchema: z.object({ tool: z.string().min(1).max(128) }),
    },
    async ({ tool }) => {
      const described = describeTool(tool);
      return described ? textResult(described) : errorResult('unknown tool: ' + tool);
    },
  );

  server.registerTool(
    'run',
    {
      description: 'Call one tool by name with JSON arguments.',
      inputSchema: z.object({
        tool: z.string().min(1).max(128),
        args: z.record(z.string(), z.unknown()).default({}),
      }),
    },
    async ({ tool, args }) => {
      const found = findTool(tool);
      if (!found) return errorResult('unknown tool: ' + tool);
      try {
        return textResult(await found.run(args));
      } catch (error) {
        return errorResult(errorMessage(error));
      }
    },
  );

  server.registerTool(
    'execute',
    {
      description:
        'Run short JavaScript against the tools, for example: const d = await tools.dns_lookup({ name: "example.com" }); return d; The code runs as an async function body and must return a JSON value.',
      inputSchema: z.object({ code: z.string().min(1).max(20_000) }),
    },
    async ({ code }) => {
      const dispatch: ToolDispatcher = async (name, args) => {
        const found = findTool(name);
        if (!found) throw new Error('unknown tool: ' + name);
        return found.run(args[0] ?? {});
      };
      try {
        const QuickJS = await loadQuickJS();
        const runUntrusted = createSandbox(QuickJS, sandboxOptions);
        return textResult(await runUntrusted(code, dispatch));
      } catch (error) {
        return errorResult(errorMessage(error));
      }
    },
  );

  return server;
}
