import type { APIRoute } from 'astro';
import { sanityClient } from 'sanity:client';
import { DEFAULT_LOCALE, LOCALE_IDS, type LocaleId } from '../../lib/locales';
import { localePath } from '../../lib/i18n';
import { brevoKey, fill, mailDryRun, paragraphs, rowsHtml, sendMail, senderFor } from '../mail';
import { humanCheck } from '../turnstile';

/**
 * POST /api/apply - the gallery application form (ApplicationForm.astro).
 *
 * Takes the four fields, checks them, checks that applications are open
 * (Site settings → Applications), turns away bots and repeats, and sends two
 * emails through Brevo: the submission to the team, a confirmation to the
 * applicant - then sends the browser to the thank-you page named in Site
 * settings (a 303, or the address in the JSON answer). Nothing is stored: the dataset is world-readable, so an
 * application document would publish the applicant's email, and the
 * private database went with the site accounts. The emails are the record.
 *
 * Without the BREVO_API_KEY Pages secret (mail.ts) this answers 503 and the
 * form shows its failure state with the contact address - never a false
 * "sent". The one exception is a branch preview, where APPLY_DRY_RUN=1
 * (wrangler.toml) lets the flow be tried end to end with the emails logged
 * instead of sent.
 */
export const prerender = false;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUPLICATE_WINDOW_SECONDS = 15 * 60;

interface Submission {
  firstName: string;
  lastName: string;
  gallery: string;
  email: string;
  lang: LocaleId;
}

interface FormSettings {
  open?: boolean;
  recipient?: string;
  cc?: string;
  senderName?: string;
  senderEmail?: string;
  confirmationSubject?: string;
  confirmationText?: string;
  contactEmail?: string;
  siteName?: string;
  /** Slug of the thank-you page in the form's language, when one is set. */
  successSlug?: string;
}

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

/** A plain answer for a browser that posted the form without JavaScript. */
const page = (status: number, title: string, text: string) =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><meta name="robots" content="noindex"></head>` +
      `<body style="font-family:system-ui;padding:3rem;max-width:40rem"><h1>${title}</h1><p>${text}</p><p><a href="javascript:history.back()">← back</a></p></body></html>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } },
  );

const clean = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : '';

async function readBody(request: Request): Promise<Record<string, string>> {
  const type = request.headers.get('content-type') ?? '';
  if (type.includes('application/json')) {
    const body = await request.json().catch(() => null);
    return body && typeof body === 'object' ? (body as Record<string, string>) : {};
  }
  const data = await request.formData().catch(() => null);
  const out: Record<string, string> = {};
  data?.forEach((value, key) => (out[key] = String(value)));
  return out;
}

async function settings(lang: LocaleId): Promise<FormSettings> {
  const result = await sanityClient.fetch<FormSettings | null>(
    `*[_type == "siteSettings"][0]{
      "open": applications.open,
      "recipient": applications.recipient,
      "cc": applications.cc,
      "senderName": applications.senderName,
      "senderEmail": applications.senderEmail,
      "confirmationSubject": coalesce(applications.confirmationSubject[$lang], applications.confirmationSubject.en),
      "confirmationText": coalesce(applications.confirmationText[$lang], applications.confirmationText.en),
      "successSlug": coalesce(applications.successPage->slug[$lang].current, applications.successPage->slug.en.current),
      contactEmail, siteName
    }`,
    { lang },
  );
  return result ?? {};
}

/**
 * The same address twice in a quarter of an hour is a double click, not a
 * second gallery. Checking and marking are separate (as in newsletter.ts,
 * 2026-10-02): marking before the send locked an address out for the window
 * when the send FAILED, so a gallery retrying after a mail hiccup was told
 * "already received" about a request nobody got.
 */
async function repeatKey(email: string): Promise<Request> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.toLowerCase()));
  return new Request(`https://apply.invalid/${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')}`);
}

async function isRepeat(email: string): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  const cache = await caches.open('apply');
  return !!(await cache.match(await repeatKey(email)));
}

/** Remember the address once its emails are sent, and only then. */
async function markSeen(email: string): Promise<void> {
  if (typeof caches === 'undefined') return;
  const cache = await caches.open('apply');
  await cache.put(await repeatKey(email), new Response('1', { headers: { 'cache-control': `max-age=${DUPLICATE_WINDOW_SECONDS}` } }));
}

async function deliver(apiKey: string, s: Submission, cfg: FormSettings): Promise<void> {
  const sender = senderFor(cfg.senderName || cfg.siteName, cfg.senderEmail);
  const to = cfg.recipient || cfg.contactEmail;
  if (!to) throw new Error('No recipient configured in Site settings → Applications.');

  const rows: [string, string][] = [
    ['First name', s.firstName],
    ['Last name', s.lastName],
    ['Gallery', s.gallery],
    ['Email', s.email],
    ['Language', s.lang],
  ];
  await sendMail(apiKey, {
    sender,
    to: [{ email: to }],
    ...(cfg.cc ? { cc: [{ email: cfg.cc }] } : {}),
    replyTo: { email: s.email, name: `${s.firstName} ${s.lastName}` },
    subject: `Gallery application: ${s.gallery}`,
    html: `<p>A gallery asked for the application pack through the website.</p>${rowsHtml(rows)}`,
  });

  const values = { firstName: s.firstName, lastName: s.lastName, gallery: s.gallery, email: s.email };
  const text = fill(
    cfg.confirmationText ||
      'Dear {firstName},\n\nThank you for your interest in ceramic brussels. We have received your request and will be in touch with the application form and all the relevant information shortly.\n\nThe ceramic brussels team',
    values,
  );
  await sendMail(apiKey, {
    sender,
    to: [{ email: s.email, name: `${s.firstName} ${s.lastName}` }],
    replyTo: { email: to },
    subject: fill(cfg.confirmationSubject || 'Your application to ceramic brussels', values),
    text,
    html: paragraphs(text),
  });
}

export const POST: APIRoute = async ({ request }) => {
  const wantsJson = (request.headers.get('accept') ?? '').includes('application/json');
  const answer = (status: number, error: string, title: string, text: string) =>
    wantsJson ? json(status, { ok: false, error }) : page(status, title, text);

  // Same origin only: the form lives on this site and nowhere else.
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return answer(403, 'origin', 'Not allowed', 'Cross-site request.');

  const body = await readBody(request);
  // The hidden field only a bot fills in: say yes, send nothing.
  if (clean(body.website, 10)) return wantsJson ? json(200, { ok: true }) : page(200, 'Thank you', 'Your request has been received.');

  // Cloudflare Turnstile (src/server/turnstile.ts): no valid token, no request.
  if (!(await humanCheck(request, body, 'apply'))) {
    return answer(400, 'check', 'Please try again', 'We could not confirm the request came from a person. Please reload the page and try again.');
  }

  const lang = (LOCALE_IDS as string[]).includes(body.lang) ? (body.lang as LocaleId) : DEFAULT_LOCALE;
  const submission: Submission = {
    firstName: clean(body.firstName, 120),
    lastName: clean(body.lastName, 120),
    gallery: clean(body.gallery, 200),
    email: clean(body.email, 254),
    lang,
  };
  if (!submission.firstName || !submission.lastName || !submission.gallery || !EMAIL.test(submission.email)) {
    return answer(400, 'invalid', 'Something is missing', 'Please fill in every field with a valid email address.');
  }

  const cfg = await settings(lang);
  if (cfg.open === false) return answer(403, 'closed', 'Applications are closed', 'Applications are not open at the moment.');

  const apiKey = brevoKey();
  // Branch previews (wrangler.toml [env.preview.vars]) may run the whole flow
  // without an email service: the submission goes to the log and the browser
  // on to the thank-you page. Production never has APPLY_DRY_RUN, so there a
  // missing key still refuses rather than pretend.
  const dryRun = mailDryRun();
  if (!apiKey && !dryRun) {
    console.error('[apply] BREVO_API_KEY is not set; submission not delivered');
    return answer(503, 'unconfigured', 'Not available yet', `The form is not connected yet. Please write to ${cfg.recipient || cfg.contactEmail || 'the team'}.`);
  }

  if (await isRepeat(submission.email)) return answer(409, 'duplicate', 'Already received', 'We already have a request from this address.');

  try {
    if (dryRun) console.warn('[apply] APPLY_DRY_RUN: not delivered', JSON.stringify({ ...submission, to: cfg.recipient, cc: cfg.cc }));
    else await deliver(apiKey!, submission, cfg);
  } catch (error) {
    console.error('[apply] delivery failed:', error instanceof Error ? error.message : error);
    return answer(502, 'delivery', 'Could not send', `Your request could not be sent. Please write to ${cfg.recipient || cfg.contactEmail || 'the team'}.`);
  }
  await markSeen(submission.email);

  // Sent. The thank-you page when Site settings names one: a redirect for a
  // browser that posted the form itself, its address for the script.
  const next = cfg.successSlug ? localePath(lang, cfg.successSlug) : undefined;
  if (wantsJson) return json(200, { ok: true, ...(next ? { redirect: next } : {}) });
  if (next) return new Response(null, { status: 303, headers: { location: next, 'cache-control': 'no-store' } });
  return page(200, 'Thank you', 'Your request has been received. A confirmation is on its way to you.');
};

export const GET: APIRoute = () => json(405, { ok: false, error: 'method' });
