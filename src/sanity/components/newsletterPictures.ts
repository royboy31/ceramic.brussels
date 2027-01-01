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
type Run = NonNullable<TextSpec['runs']>[number];

const fontOf = (spec: TextSpec, r: Run, size = r.size ?? spec.size) =>
  // No italic files yet: the browser slants the upright ones, as Apple Mail does.
  `${r.italic ?? spec.italic ? 'italic ' : ''}${r.weight ?? spec.weight} ${size}px "${FAMILY}", Helvetica, Arial, sans-serif`;

function setType(ctx: Ctx, spec: TextSpec, r: Run = { text: '' }, size?: number) {
  ctx.font = fontOf(spec, r, size);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spec.spacing}px`;
}

/** A word, a space or a line break, in the style of the run it came from. */
type Piece = { text: string; run: Run; kind: 'word' | 'space' | 'br'; w: number };
type Line = { pieces: Piece[]; width: number; height: number; size: number; indent: number };

/** Metrics of the face at a size: where the baseline sits in a line box. */
function metrics(ctx: Ctx, spec: TextSpec, run: Run, size: number) {
  setType(ctx, spec, run, size);
  const m = ctx.measureText('Hg');
  return { ascent: m.fontBoundingBoxAscent || size * 0.8, descent: m.fontBoundingBoxDescent || size * 0.2 };
}

function layout(ctx: Ctx, spec: TextSpec, room: number) {
  const runs: Run[] = spec.runs?.length ? spec.runs.map((r) => ({ ...r })) : [{ text: spec.text }];
  // The drop capital: the first letter, out of the flow, beside the first lines.
  let cap: { text: string; w: number; until: number } | null = null;
  if (spec.dropcap) {
    const first = runs.find((r) => r.text.trim());
    const m = first?.text.match(/^(\s*)(\S)/u);
    if (first && m) {
      first.text = first.text.slice(m[0].length);
      setType(ctx, { ...spec, weight: 400 }, { text: '', weight: 400 }, 44);
      // .dropcap: float left, 44 px on a 38 px line, 2 px above, 3 px after.
      cap = { text: m[2], w: ctx.measureText(m[2]).width + 3, until: 40 };
    }
  }
  const pieces: Piece[] = [];
  for (const run of runs) {
    for (const part of run.text.split(/(\r?\n| +)/)) {
      if (!part) continue;
      setType(ctx, spec, run);
      const kind = /\n/.test(part) ? 'br' : /^ +$/.test(part) ? 'space' : 'word';
      pieces.push({ text: kind === 'space' ? ' ' : part, run, kind, w: kind === 'br' ? 0 : ctx.measureText(kind === 'space' ? ' ' : part).width });
    }
  }
  const bulletIndent = spec.bullet ? 18 : 0;
  const lines: Line[] = [];
  let top = 0;
  const open = (): Line => ({ pieces: [], width: 0, height: spec.lineHeight, size: spec.size, indent: bulletIndent + (cap && top < cap.until ? cap.w : 0) });
  let line = open();
  const close = () => {
    while (line.pieces.length && line.pieces[line.pieces.length - 1].kind === 'space') line.width -= line.pieces.pop()!.w;
    lines.push(line);
    top += line.height;
    line = open();
  };
  for (const p of pieces) {
    if (p.kind === 'br') {
      close();
      continue;
    }
    if (p.kind === 'space' && !line.pieces.length) continue;
    // Live text breaks a hair later than words measured one by one add up to.
    if (p.kind === 'word' && line.pieces.length && line.indent + line.width + p.w > room + 1) close();
    line.pieces.push(p);
    line.width += p.w;
    if (p.run.size) {
      line.height = Math.max(line.height, p.run.lineHeight ?? p.run.size * 1.2);
      line.size = Math.max(line.size, p.run.size);
    }
  }
  close();
  return { lines, cap };
}

function draw(spec: TextSpec): { canvas: HTMLCanvasElement; width: number; height: number } {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d') as Ctx;
  // A slanted letter leans past its measured width; a shadow spreads around the words.
  const lean = spec.italic || spec.runs?.some((r) => r.italic) ? Math.ceil(spec.size * 0.18) : 0;
  const pad = spec.shadow ? 6 : 0;
  // A paragraph keeps its whole width, as live text does. Slanted words break a few pixels sooner, so the
  // slant of a line's last letter has room to the right and is not cut at the picture's edge (Félicie's January draft).
  const room = spec.maxWidth - lean - pad * 2;
  const { lines, cap } = layout(ctx, spec, room);
  // Paragraphs keep the column's width, so lines wrap where live text would; a heading is as wide as its words.
  const widest = Math.max(...lines.map((l) => l.indent + l.width));
  const width = spec.runs ? spec.maxWidth : Math.max(1, Math.min(spec.maxWidth, Math.ceil(widest) + 2 + lean + pad * 2));
  const textHeight = lines.reduce((h, l) => h + l.height, 0);
  const height = Math.ceil(Math.max(textHeight, cap ? 40 : 0)) + pad * 2 + (spec.underline || spec.runs?.some((r) => r.under) ? 3 : 0);
  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  // Resizing a canvas resets it: set everything again.
  ctx.scale(SCALE, SCALE);
  if (spec.bg !== 'transparent') {
    ctx.fillStyle = spec.bg;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.textBaseline = 'alphabetic';
  if (spec.shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 12 * SCALE;
    ctx.shadowOffsetY = 1 * SCALE;
  }
  const inner = width - pad * 2 - lean;
  let top = pad;
  lines.forEach((l, i) => {
    const { ascent, descent } = metrics(ctx, spec, { text: '' }, l.size);
    const y = top + (l.height - (ascent + descent)) / 2 + ascent;
    let x = pad + l.indent + (spec.align === 'center' ? (inner - l.indent - l.width) / 2 : spec.align === 'right' ? inner - l.width - 1 : spec.runs ? 0 : 1);
    if (spec.bullet && i === 0) {
      setType(ctx, spec);
      ctx.fillStyle = spec.color;
      ctx.fillText('\u2022', pad + 5, y);
    }
    l.pieces.forEach((p, j) => {
      const r = p.run;
      const next = l.pieces[j + 1];
      if (r.mark) {
        // .mark: 3 px either side of the marked words, the line's full height.
        const first = j === 0 || l.pieces[j - 1].run !== r;
        const last = !next || next.run !== r;
        ctx.fillStyle = r.mark;
        ctx.fillRect(x - (first ? 3 : 0), top + (l.height - (r.size ?? spec.size) * 1.25) / 2, p.w + (first ? 3 : 0) + (last ? 3 : 0), (r.size ?? spec.size) * 1.25);
      }
      setType(ctx, spec, r);
      ctx.fillStyle = r.color ?? spec.color;
      if (p.kind === 'word') ctx.fillText(p.text, x, y);
      if (r.under && (p.kind === 'word' || (next && next.run === r))) {
        ctx.fillStyle = r.under.color;
        ctx.fillRect(x, y + 3, p.w, r.under.thickness);
      }
      x += p.w;
    });
    if (spec.underline) {
      ctx.fillStyle = spec.color;
      ctx.fillRect(x - l.width, y + 3, l.width, 1);
    }
    top += l.height;
  });
  if (cap) {
    const capRun = { text: '', weight: 400 };
    const { ascent, descent } = metrics(ctx, { ...spec, weight: 400 }, capRun, 44);
    setType(ctx, { ...spec, weight: 400 }, capRun, 44);
    ctx.fillStyle = spec.color;
    ctx.fillText(cap.text, pad + (spec.bullet ? 18 : 0), pad + 2 + (38 - (ascent + descent)) / 2 + ascent);
  }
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
  // Drawn in any session before: Sanity already has the file under its name
  // (the key is the words and the look), so a fresh tab does not upload again.
  if (missing.length) {
    const found: { name: string; url: string }[] = await client.fetch(
      '*[_type == "sanity.imageAsset" && originalFilename in $names]{ "name": originalFilename, url }',
      { names: missing.map((s) => `${s.key}.png`) },
    );
    const byName = new Map(found.map((f) => [f.name, f.url]));
    for (const spec of missing) {
      const url = byName.get(`${spec.key}.png`);
      if (url) {
        const { width, height } = draw(spec);
        uploaded.set(spec.key, { src: url, width, height });
      }
    }
  }
  // Four at a time: Sanity answers "Too many in-flight requests" (429) to
  // eighty uploads at once, which is what a fresh tab's first test or
  // prepare sent (3 Dec).
  const queue = specs.filter((s) => !uploaded.has(s.key)).filter((s, i, all) => all.findIndex((t) => t.key === s.key) === i);
  const one = async (spec: TextSpec) => {
    const { canvas, width, height } = draw(spec);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('A heading could not be drawn.'))), 'image/png'));
    for (let attempt = 0; ; attempt++) {
      try {
        const asset = await client.assets.upload('image', blob, { filename: `${spec.key}.png` });
        if (!asset?.url) throw new Error('A heading picture did not upload.');
        uploaded.set(spec.key, { src: asset.url, width, height });
        return;
      } catch (err: any) {
        const busy = err?.statusCode === 429 || /too many/i.test(String(err?.message));
        if (!busy || attempt >= 5) throw err;
        await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(4, queue.length) }, async () => {
      for (let spec = queue.shift(); spec; spec = queue.shift()) await one(spec);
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
