import type { Env } from './env';

export interface UpstreamIdentity {
  id: string;
  email?: string;
  name?: string;
}

function callbackUrl(env: Env): string {
  return env.ISSUER_URL + '/callback';
}

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) throw new Error('unexpected upstream response');
  return Object.fromEntries(Object.entries(value));
}

function stringField(source: Record<string, unknown>, key: string): string | undefined {
  const value = source[key];
  return typeof value === 'string' ? value : undefined;
}

export function githubAuthorizeUrl(env: Env, state: string, codeChallenge: string): string {
  const params = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: callbackUrl(env),
    scope: 'read:user user:email',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });
  return 'https://github.com/login/oauth/authorize?' + params.toString();
}

export async function exchangeGithub(
  env: Env,
  code: string,
  verifier: string,
): Promise<UpstreamIdentity> {
  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: callbackUrl(env),
      code_verifier: verifier,
    }),
  });
  const tokenData = record(await tokenRes.json());
  const accessToken = stringField(tokenData, 'access_token');
  if (!accessToken) throw new Error('github token exchange failed');
  const userRes = await fetch('https://api.github.com/user', {
    headers: {
      accept: 'application/vnd.github+json',
      authorization: 'Bearer ' + accessToken,
      'user-agent': 'mcp-of-anything',
    },
  });
  const user = record(await userRes.json());
  const id = user.id;
  if (typeof id !== 'number' && typeof id !== 'string') throw new Error('github user id missing');
  return {
    id: 'github-' + String(id),
    email: stringField(user, 'email'),
    name: stringField(user, 'login'),
  };
}

export function googleAuthorizeUrl(env: Env, state: string, codeChallenge: string): string {
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: callbackUrl(env),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + params.toString();
}

export async function exchangeGoogle(
  env: Env,
  code: string,
  verifier: string,
): Promise<UpstreamIdentity> {
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: callbackUrl(env),
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
  });
  const tokenData = record(await tokenRes.json());
  const idToken = stringField(tokenData, 'id_token');
  if (!idToken) throw new Error('google token exchange failed');
  const payloadPart = idToken.split('.')[1];
  if (!payloadPart) throw new Error('malformed google id token');
  const json = atob(payloadPart.replace(/-/g, '+').replace(/_/g, '/'));
  const claims = record(JSON.parse(json));
  const sub = stringField(claims, 'sub');
  if (!sub) throw new Error('google subject missing');
  return {
    id: 'google-' + sub,
    email: stringField(claims, 'email'),
    name: stringField(claims, 'name'),
  };
}
