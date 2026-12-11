import { WorkerEntrypoint } from 'cloudflare:workers';
import { handleAuthorize } from './authorize';
import { handleCallback } from './callback';
import type { Env } from './env';
import { getAuthorizationServer } from './oauth';

export default class AuthServer extends WorkerEntrypoint<Env> {
  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const server = getAuthorizationServer(this.env);
    if (url.pathname === '/authorize') {
      return handleAuthorize(request, this.env, server.getOAuthApi(this.env));
    }
    if (url.pathname === '/callback') {
      return handleCallback(request, this.env, server.getOAuthApi(this.env));
    }
    return server.fetch(request, this.env, this.ctx);
  }

  validateToken(resource: string, token: string) {
    return getAuthorizationServer(this.env).validateToken(resource, token, this.env);
  }
}
