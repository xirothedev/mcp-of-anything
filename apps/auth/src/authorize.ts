import { AuthorizationError } from '@cloudflare/workers-oauth-provider';
import type { ConsentDescription } from '@cloudflare/workers-oauth-provider';
import { randomVerifier, s256 } from './crypto';
import type { Env } from './env';
import { escapeHtml, htmlResponse, page } from './html';
import type { OAuthApi } from './oauth';
import { githubAuthorizeUrl, googleAuthorizeUrl } from './providers';

function consentPage(details: ConsentDescription, handle: string): string {
  const name = escapeHtml(details.clientName);
  const origin = details.clientDomain
    ? 'Published by <strong>' + escapeHtml(details.clientDomain) + '</strong>.'
    : 'This app registered itself; its name is not verified.';
  const scopes = details.scope
    .map(
      (scope) =>
        '<label><input type="checkbox" name="scope" value="' +
        escapeHtml(scope) +
        '" checked> ' +
        escapeHtml(scope) +
        '</label>',
    )
    .join('');
  const loopback = details.redirectIsLoopback
    ? '<p><strong>This sends access to an app on your computer.</strong> Continue only if you just started signing in from it.</p>'
    : '';
  return page(
    'Authorize ' + details.clientName,
    '<h1>Allow ' +
      name +
      ' to access your account?</h1>' +
      '<p>' +
      origin +
      ' Access will be sent to <strong>' +
      escapeHtml(details.redirectHost) +
      '</strong>.</p>' +
      loopback +
      '<form method="post">' +
      '<input type="hidden" name="handle" value="' +
      escapeHtml(handle) +
      '">' +
      scopes +
      '<fieldset><legend>Sign in with</legend>' +
      '<label><input type="radio" name="provider" value="github" checked> GitHub</label>' +
      '<label><input type="radio" name="provider" value="google"> Google</label></fieldset>' +
      '<p><button name="decision" value="approve">Allow</button><button name="decision" value="deny">Deny</button></p>' +
      '</form>',
  );
}

function errorResponse(error: unknown): Response {
  if (error instanceof AuthorizationError && error.redirectTo) {
    return Response.redirect(error.redirectTo, 302);
  }
  if (error instanceof AuthorizationError) {
    return htmlResponse(
      page(
        'Authorization failed',
        '<h1>Authorization failed</h1><p>' + escapeHtml(error.message) + '</p>',
      ),
      400,
    );
  }
  throw error;
}

export async function handleAuthorize(
  request: Request,
  env: Env,
  oauth: OAuthApi,
): Promise<Response> {
  try {
    const authRequest = await oauth.parseAuthRequest(request);
    if (request.method === 'GET') {
      const details = await oauth.describeConsent(authRequest);
      const consent = await oauth.beginConsent(authRequest);
      consent.headers.set('content-type', 'text/html; charset=utf-8');
      return new Response(consentPage(details, consent.handle), { headers: consent.headers });
    }
    if (request.method !== 'POST') return new Response('method not allowed', { status: 405 });
    const form = await request.formData();
    const handle = String(form.get('handle'));
    if (form.get('decision') !== 'approve') {
      const denied = await oauth.denyConsent(request, handle);
      return new Response(null, { status: 302, headers: denied.headers });
    }
    const provider = form.get('provider') === 'google' ? 'google' : 'github';
    const approved = await oauth.approveConsent(request, handle, {
      scope: form.getAll('scope').map(String),
    });
    const verifier = randomVerifier();
    const { state, headers } = await oauth.beginUpstream(approved.request, {
      data: { verifier, provider },
      headers: approved.headers,
    });
    const challenge = await s256(verifier);
    headers.set(
      'Location',
      provider === 'google'
        ? googleAuthorizeUrl(env, state, challenge)
        : githubAuthorizeUrl(env, state, challenge),
    );
    return new Response(null, { status: 302, headers });
  } catch (error) {
    return errorResponse(error);
  }
}
