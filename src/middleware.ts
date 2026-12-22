import { defineMiddleware } from 'astro:middleware';
import type { FilterDefault } from '@sanity/client';
import { sanityClient } from 'sanity:client';
import { runLive, runWithPreview } from './lib/previewContext';
import { previewToken } from './server/runtime';
import { readPreviewCookie, verifyPreviewCookie } from './server/preview';
import { hubTabPath, lockedTabFromPath } from './lib/hubs';
import { platformFromPath } from './lib/exhibitorsPlatform';
import { localePath } from './lib/i18n';
import { DEFAULT_LOCALE, isHeldBack, type LocaleId } from './lib/locales';
import { gateOpen, vipEnv } from './server/vip';
import { getGuest, needsDetails } from './server/vipGuests';
import { readVipSession, REALMS } from './server/vipSession';

/**
 * Two jobs, only on the deployed Worker (and `astro dev`):
 *
 * 1. Let a /preview/… request in on a valid preview cookie, then render the
 *    page with a drafts-reading, stega-encoding client, so every field on it
 *    opens in the Studio from its overlay.
 * 2. Keep the VIP hub's locked tabs behind their code (docs/vip-access.md):
 *    a request with a VIP session is rendered on request from published
 *    content; every other one is sent to the hub's access page.
 *
 * Everything else passes straight through. The static pages are prerendered
 * at build time; this runs for them then too, and does nothing.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;

  if (pathname === '/preview' || pathname.startsWith('/preview/')) return preview(context, next);

  const locked = lockedTabFromPath(pathname);
  if (locked) return vipGate(context, next, locked);

  if (platformFromPath(pathname)) return platformGate(context, next);

  return next();
});

type Next = () => Promise<Response>;
type Ctx = Parameters<Parameters<typeof defineMiddleware>[0]>[0];

/**
 * The VIP gate. Open for an editor with the preview cookie and for everyone
 * while Site settings → VIP says no code is needed; otherwise a KV read on
 * the session cookie decides. Under `astro dev` there is no Worker and no
 * KV, and the tab renders like any other. A locked tab's answer is never
 * cached and never indexed, whichever way the gate went.
 */
async function vipGate(context: Ctx, next: Next, locked: { lang: LocaleId; tab: string }): Promise<Response> {
  const { request, url } = context;
  const env = await vipEnv();
  if (!env) return next();

  // A held-back language is off the site (Dutch, while it is retranslated):
  // `public/_redirects` sends every /nl/ address to the English homepage, but
  // a rule there is not applied to a request the Worker answers, and the VIP
  // hub's locked tabs are exactly those. So the same 302, here.
  if (isHeldBack(locked.lang)) {
    return new Response(null, {
      status: 302,
      headers: {
        location: localePath(DEFAULT_LOCALE, ''),
        'cache-control': 'no-store',
        'x-robots-tag': 'noindex, nofollow',
      },
    });
  }

  // Pages serves every address in its slash form; the on-demand route insists on it too.
  if (!url.pathname.endsWith('/')) {
    return new Response(null, { status: 308, headers: { location: `${url.pathname}/${url.search}`, 'cache-control': 'no-store' } });
  }

  const token = previewToken();
  const access = localePath(locked.lang, hubTabPath('vip', 'access', locked.lang));
  const toAccess = (query: string) =>
    new Response(null, {
      status: 302,
      headers: { location: `${access}?${query}`, 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow' },
    });

  let allowed = !!token && (await verifyPreviewCookie(readPreviewCookie(request), token));
  if (!allowed) allowed = !(await gateOpen());
  if (!allowed) {
    const session = await readVipSession(env.VIP_SESSIONS, request);
    if (!session) return toAccess(`next=${encodeURIComponent(url.pathname)}`);
    // The name step (Baïlo, 4 Nov 2026): required, asked once, before any
    // locked tab. A session from before it carries no answer: ask the list.
    // A session that still says "needed" may be on another device of a guest
    // who has since answered, so the list has the last word.
    let owesDetails = false;
    if (session.details !== 'ok') {
      const guest = await getGuest(env.VIP_DB, session.guestId).catch(() => null);
      owesDetails = !!guest && needsDetails(guest);
    }
    if (owesDetails) return toAccess(`next=${encodeURIComponent(url.pathname)}&step=details#vip-details`);
  }

  // Read to the end inside the store, as the preview does: the frontmatter
  // runs as the stream is pulled.
  const response = await runLive(async () => {
    const rendered = await next();
    const body = await rendered.text();
    return new Response(body, rendered);
  });
  response.headers.set('cache-control', 'private, no-store');
  response.headers.set('x-robots-tag', 'noindex, nofollow');
  return response;
}

/**
 * The exhibitors platform's gate (docs/exhibitors-platform.md). Unlike the
 * VIP tabs there is no separate access page: the one address renders the
 * password form or the platform, and this gate only decides which, through
 * `locals.exhibitorEntered` - an exhibitor session, or the editors' preview
 * cookie. Both states are rendered live by the Worker, never cached, never
 * indexed. Under `astro dev` there is no Worker and no KV: the platform
 * renders entered, exactly as the VIP tabs render unlocked there.
 */
async function platformGate(context: Ctx, next: Next): Promise<Response> {
  const { request, url } = context;
  const env = await vipEnv();
  if (!env) {
    (context.locals as Record<string, unknown>).exhibitorEntered = true;
    return next();
  }

  if (!url.pathname.endsWith('/')) {
    return new Response(null, { status: 308, headers: { location: `${url.pathname}/${url.search}`, 'cache-control': 'no-store' } });
  }

  const token = previewToken();
  let entered = !!token && (await verifyPreviewCookie(readPreviewCookie(request), token));
  if (!entered) entered = (await readVipSession(env.VIP_SESSIONS, request, REALMS.exhibitor)) !== null;
  (context.locals as Record<string, unknown>).exhibitorEntered = entered;

  const response = await runLive(async () => {
    const rendered = await next();
    const body = await rendered.text();
    return new Response(body, rendered);
  });
  response.headers.set('cache-control', 'private, no-store');
  response.headers.set('x-robots-tag', 'noindex, nofollow');
  return response;
}

async function preview(context: Ctx, next: Next): Promise<Response> {
  const token = previewToken();
  if (!token) {
    return new Response('Preview is not configured on this deployment: SANITY_VIEWER_TOKEN is not set.', {
      status: 503,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  if (!(await verifyPreviewCookie(readPreviewCookie(context.request), token))) {
    return new Response(deniedPage(), {
      status: 401,
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
    });
  }

  // `studioUrl` becomes the "Open in Studio" link on every encoded string:
  // the client appends `/intent/edit/…` to it. The Studio runs on hash
  // routing, so it has to be `/studio/#` - with `/studio` the link was a path
  // no file answers, and every one of them was a 404.
  const client = sanityClient.withConfig({
    token,
    useCdn: false,
    perspective: 'drafts',
    stega: { enabled: true, studioUrl: '/studio/#', filter: stegaFilter },
  });

  // The page is read to the end *inside* the store: Astro streams a
  // response, and the frontmatter that runs the queries executes as the
  // stream is pulled - which would otherwise happen after this returns.
  const response = await runWithPreview(client, async () => {
    const rendered = await next();
    // Internal links keep the reader inside /preview/: a page's links are
    // written site-absolute (/en/…), and following one out of the preview
    // lands on the published site - for a hidden page (previous editions,
    // while PAST_EDITIONS_PUBLIC is off) that is a bounce to /exhibitors/,
    // which reads as "the preview is broken" (Léonie, 2026-11-03). Only a
    // root-relative href with a locale prefix is rewritten: canonical,
    // hreflang and og URLs are absolute with a host, /api/ and /studio
    // carry no locale, and hrefs are never stega-encoded (url and path are
    // PLAIN_KEYS), so the pattern cannot tear an encoded string.
    const body = (await rendered.text()).replace(/href="\/(en|fr|nl)\//g, 'href="/preview/$1/');
    return new Response(body, rendered);
  });

  response.headers.set('cache-control', 'no-store');
  response.headers.set('x-robots-tag', 'noindex, nofollow');
  return response;
}

/**
 * Which strings a preview render may stega-encode.
 *
 * The encoding appends invisible characters to a string so the Studio can
 * map it back to its field. That is right for text an editor reads on the
 * page and wrong for a value the page code compares: an encoded "talks" is
 * not "talks", so the Talks tab rendered empty in preview, the partner tabs
 * lost their partners, and every Style setting was ignored. The client's own
 * filter already leaves dates, URLs, slugs and ids alone; this adds every
 * value picked from a fixed list in the schemas, every Style setting, and the
 * few strings that are built into links or ids.
 */
const PLAIN_KEYS = new Set([
  // fixed lists (schemaTypes: options.list)
  'section', 'tier', 'kind', 'family', 'category', 'groups', 'group', 'languages', 'route', 'appliesTo', 'venue',
  'imageSide', 'aspect', 'display', 'variant', 'layout', 'level',
  // Style tab (objects/textStyle.ts), stored under each field's `style`
  'style', 'size', 'weight', 'transform', 'colour', 'background', 'align', 'marginTop', 'marginBottom',
  'lineHeight', 'letterSpacing', 'customSize', 'customColour', 'customBackground',
  // built into ids, codes and links. `slug` covers the per-language page
  // slugs (slug.en.current), which the client's own rule misses: encoded,
  // no hub tab found its page and preview dropped every tab's own text.
  // `url` covers the embed block's per-language address (url.en …): an
  // encoded address would break the iframe src outright.
  'anchor', 'countryCode', 'country', 'instagram', 'phone', 'slug', 'url',
  // ceramic and the city: the postcode files a venue under its municipality
  // (brusselsMunicipalities.ts) and the links are hrefs
  'postcode', 'website', 'vernissageUrl', 'mapUrl',
  // addresses built into mailto: links (contact page, press, the application form)
  'contactEmail', 'pressEmail', 'recipient', 'cc', 'senderEmail',
  // a "link to this site" mark's path in rich text (links.ts sitePath)
  'path',
  // agenda calendar entries (pageBuilder agendaEntry): the component parses
  // these into Date objects, and an encoded ISO string is not a date
  'date', 'endDate',
]);

const stegaFilter: FilterDefault = (props) =>
  props.sourcePath.some((segment) => typeof segment === 'string' && PLAIN_KEYS.has(segment))
    ? false
    : props.filterDefault(props);

function deniedPage(): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Preview</title>
<style>body{font-family:system-ui,sans-serif;max-width:36rem;margin:4rem auto;padding:0 1.5rem;line-height:1.5;color:#1a1a1a}a{color:inherit}</style>
</head><body>
<h1>This is a preview address</h1>
<p>It only opens from the Studio: Preview in the top bar, or Open preview in a document’s menu.</p>
<p><a href="/studio/">Open the Studio</a></p>
</body></html>`;
}
