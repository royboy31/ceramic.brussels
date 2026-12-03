import type { SanityClient } from 'sanity';
import type { TextPicture, TextSpec } from '../../newsletter/render';

/**
 * Settings → "Headings sent as: Pictures": the labels, headlines and button
 * words drawn in Noi Grotesk, so Gmail and Outlook show the brand font too
 * (neither loads a web font). Drawn here, in the Studio's browser, from the
 * same WOFF2 files the site serves - no font file anywhere else, nothing on
 * the server. render.ts says what to draw (a TextSpec each) and where the
 * pictures go; this file only draws and stores them.
 *
 * Two kinds: the preview's, kept in the page as data URLs and never
 * uploaded, and the email's, uploaded to Sanity's assets on a test or a
 * prepare (cdn.sanity.io; an identical picture is stored once). Both are
 * remembered by key for as long as the Studio tab is open.
 */

const FAMILY = 'Noi Grotesk (newsletter)';
const WEIGHTS = [400, 500, 600, 900];
/** Drawn at twice the size, for sharp text on phones and Retina screens. */
const SCALE = 2;

let fonts: Promise<void> | null = null;
function loadFonts(): Promise<void> {
  fonts ??= Promise.all(
    WEIGHTS.map(async (w) => {
      const face = new FontFace(FAMILY, `url(/fonts/noi-grotesk-${w}.woff2) format('woff2')`, { weight: String(w) });
      await face.load();
      document.fonts.add(face);
    }),
  )
    .then(() => undefined)
    .catch((e) => {
      fonts = null;
      throw new Error(`The Noi Grotesk files did not load, so the headings cannot be drawn (${(e as Error).message}).`);
    });
  return fonts;
}

type Ctx = CanvasRenderingContext2D & { letterSpacing?: string };

function setType(ctx: Ctx, spec: TextSpec) {
  // No italic files yet: the browser slants the upright ones, as Apple Mail does.
  ctx.font = `${spec.italic ? 'italic ' : ''}${spec.weight} ${spec.size}px "${FAMILY}", Helvetica, Arial, sans-serif`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spec.spacing}px`;
}

/** The text's own line breaks, then word wrap at the width it has in the email. */
function wrap(ctx: Ctx, text: string, max: number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    let line = '';
    for (const word of para.split(/ +/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > max) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

function draw(spec: TextSpec): { canvas: HTMLCanvasElement; width: number; height: number } {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d') as Ctx;
  setType(ctx, spec);
  const rows = wrap(ctx, spec.text, spec.maxWidth);
  const widths = rows.map((r) => ctx.measureText(r).width);
  // A slanted letter leans past its measured width; a shadow spreads around the words.
  const lean = spec.italic ? Math.ceil(spec.size * 0.18) : 0;
  const pad = spec.shadow ? 6 : 0;
  const width = Math.max(1, Math.min(spec.maxWidth, Math.ceil(Math.max(...widths)) + 2 + lean + pad * 2));
  const height = rows.length * spec.lineHeight + pad * 2 + (spec.underline ? 3 : 0);
  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  // Resizing a canvas resets it: set everything again.
  ctx.scale(SCALE, SCALE);
  if (spec.bg !== 'transparent') {
    ctx.fillStyle = spec.bg;
    ctx.fillRect(0, 0, width, height);
  }
  setType(ctx, spec);
  ctx.fillStyle = spec.color;
  ctx.textBaseline = 'alphabetic';
  if (spec.shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 12 * SCALE;
    ctx.shadowOffsetY = 1 * SCALE;
  }
  const m = ctx.measureText('Hg');
  const ascent = m.fontBoundingBoxAscent || spec.size * 0.8;
  const descent = m.fontBoundingBoxDescent || spec.size * 0.2;
  rows.forEach((r, i) => {
    const room = width - pad * 2 - lean;
    const x = pad + (spec.align === 'center' ? (room - widths[i]) / 2 : spec.align === 'right' ? room - widths[i] - 1 : 1);
    const y = pad + i * spec.lineHeight + (spec.lineHeight - (ascent + descent)) / 2 + ascent;
    ctx.fillText(r, x, y);
    if (spec.underline) ctx.fillRect(x, y + 3, widths[i], 1);
  });
  return { canvas, width, height };
}

const previews = new Map<string, TextPicture>();
const uploaded = new Map<string, TextPicture>();

/** For the Studio preview: drawn, kept in the page, never uploaded. */
export async function previewPictures(specs: TextSpec[]): Promise<Record<string, TextPicture>> {
  const missing = specs.filter((s) => !previews.has(s.key));
  if (missing.length) {
    await loadFonts();
    for (const spec of missing) {
      const { canvas, width, height } = draw(spec);
      previews.set(spec.key, { src: canvas.toDataURL('image/png'), width, height });
    }
  }
  return Object.fromEntries(previews);
}

export const knownPreviews = (): Record<string, TextPicture> => Object.fromEntries(previews);

/** For a test or a send: every heading drawn and uploaded, or an error - never half. */
export async function uploadPictures(specs: TextSpec[], client: SanityClient): Promise<Record<string, TextPicture>> {
  const missing = specs.filter((s) => !uploaded.has(s.key));
  if (missing.length) await loadFonts();
  await Promise.all(
    missing.map(async (spec) => {
      const { canvas, width, height } = draw(spec);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('A heading could not be drawn.'))), 'image/png'));
      const asset = await client.assets.upload('image', blob, { filename: `${spec.key}.png` });
      if (!asset?.url) throw new Error('A heading picture did not upload.');
      uploaded.set(spec.key, { src: asset.url, width, height });
    }),
  );
  const out: Record<string, TextPicture> = {};
  for (const spec of specs) {
    const p = uploaded.get(spec.key);
    if (!p) throw new Error('A heading picture is missing.');
    out[spec.key] = p;
  }
  return out;
}
