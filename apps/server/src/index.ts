import { OAuthResourceServer } from '@cloudflare/workers-oauth-provider';
import { createMcpHandler } from 'agents/mcp/server';
import type { Env } from './env';
import { createMcpServer } from './mcp';

const mcpHandler = createMcpHandler(() => createMcpServer(), { route: '/mcp' });

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: 'mcp-of-anything-server' });
    }
    const resourceServer = new OAuthResourceServer<Env, Record<string, unknown>>({
      resourceMetadata: {
        resource: env.RESOURCE_URL,
        authorization_servers: [env.ISSUER_URL],
      },
      requiredScopes: ['mcp:read'],
      validateToken: (target) => target.AUTH_SERVER.validateToken,
      handler: {
        fetch: (innerRequest, innerEnv, innerCtx) => mcpHandler(innerRequest, innerEnv, innerCtx),
      },
    });
    return resourceServer.fetch(request, env, ctx);
  },
};
