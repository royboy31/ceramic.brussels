import { getSecret } from 'astro:env/server';

/**
 * Cloudflare Turnstile on the public forms (Tiphaine, 2026-12-08: some fifteen
 * bot "requests for information" in one night; Roy: Turnstile, not a
 * captcha). The widget is invisible - a visitor sees nothing unless
 * Cloudflare is unsure - and puts its token in the form as
 * `cf-turnstile-response`; this checks the token with Cloudflare.
 *
 * The secret is the `TURNSTILE_SECRET_KEY` Pages secret; the widget is
 * "ceramic.brussels forms" in Roy's Cloudflare account, its site key
 * PUBLIC_TURNSTILE_SITE_KEY in wrangler.toml. Without the secret the check
 * is skipped (logged), so a form never stops working because a secret is
 * missing - the honeypot and the repeat checks still stand.
 */
export async function humanCheck(request: Request, body: Record<string, string>, route: string): Promise<boolean> {
  const secret = getSecret('TURNSTILE_SECRET_KEY');
  if (!secret) {
    console.warn(`[${route}] TURNSTILE_SECRET_KEY is not set; Turnstile check skipped`);
    return true;
  }
  const token = String(body['cf-turnstile-response'] ?? '').slice(0, 2048);
  if (!token) return false;
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);
  const ip = request.headers.get('cf-connecting-ip');
  if (ip) form.append('remoteip', ip);
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    const result = (await response.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (!result.success) console.warn(`[${route}] Turnstile refused:`, (result['error-codes'] ?? []).join(','));
    return result.success === true;
  } catch (error) {
    // Cloudflare's own check unreachable: let the person through rather than
    // lose a real request; the honeypot still stands.
    console.error(`[${route}] Turnstile unreachable:`, error instanceof Error ? error.message : error);
    return true;
  }
}
