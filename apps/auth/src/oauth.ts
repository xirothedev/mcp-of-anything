import { OAuthAuthorizationServer } from '@cloudflare/workers-oauth-provider';
import type { Env } from './env';

export type OAuthApi = ReturnType<OAuthAuthorizationServer<Env>['getOAuthApi']>;

let cached: OAuthAuthorizationServer<Env> | undefined;
let cacheKey = '';

export function getAuthorizationServer(env: Env): OAuthAuthorizationServer<Env> {
  const key = env.ISSUER_URL + '|' + env.RESOURCE_URL;
  if (!cached || cacheKey !== key) {
    cached = new OAuthAuthorizationServer<Env>({
      issuer: env.ISSUER_URL,
      resources: [env.RESOURCE_URL],
      scopesSupported: ['mcp:read', 'mcp:write', 'offline_access'],
      clientIdMetadataDocumentEnabled: true,
    });
    cacheKey = key;
  }
  return cached;
}
