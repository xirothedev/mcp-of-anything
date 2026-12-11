import { AuthorizationError } from '@cloudflare/workers-oauth-provider';
import type { Env } from './env';
import { escapeHtml, htmlResponse, page } from './html';
import type { OAuthApi } from './oauth';
import { exchangeGithub, exchangeGoogle } from './providers';

interface UpstreamData {
  verifier: string;
  provider: string;
}

function accessDeniedRedirect(
  redirectUri: string,
  state: string | undefined,
  issuer: string,
): string {
  const url = new URL(redirectUri);
  url.searchParams.set('error', 'access_denied');
  if (state) url.searchParams.set('state', state);
  url.searchParams.set('iss', issuer);
  return url.toString();
}

export async function handleCallback(
  request: Request,
  env: Env,
  oauth: OAuthApi,
): Promise<Response> {
  const url = new URL(request.url);
  try {
    const { request: original, data, headers } = await oauth.finishUpstream<UpstreamData>(request);
    const code = url.searchParams.get('code');
    if (url.searchParams.get('error') || !code) {
      headers.set(
        'Location',
        accessDeniedRedirect(original.redirectUri, original.state, env.ISSUER_URL),
      );
      return new Response(null, { status: 302, headers });
    }
    const identity =
      data.provider === 'google'
        ? await exchangeGoogle(env, code, data.verifier)
        : await exchangeGithub(env, code, data.verifier);
    const { redirectTo } = await oauth.completeAuthorization({
      request: original,
      userId: identity.id,
      metadata: { provider: data.provider, email: identity.email, name: identity.name },
      scope: original.scope,
      props: {},
    });
    headers.set('Location', redirectTo);
    return new Response(null, { status: 302, headers });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return htmlResponse(
        page(
          'Sign-in failed',
          '<h1>Sign-in failed</h1><p>' +
            escapeHtml(error.message) +
            '</p><p><a href="/">Start again</a></p>',
        ),
        400,
      );
    }
    throw error;
  }
}
