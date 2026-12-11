import type { OAuthResourceTokenValidation } from '@cloudflare/workers-oauth-provider';

export interface AuthServer {
  validateToken(
    resource: string,
    token: string,
  ): Promise<OAuthResourceTokenValidation<Record<string, unknown>> | null>;
}

export interface Env {
  AUTH_SERVER: AuthServer;
  ISSUER_URL: string;
  RESOURCE_URL: string;
  AI: Ai;
  CACHE: KVNamespace;
  DB: D1Database;
  ARTIFACTS: R2Bucket;
}
