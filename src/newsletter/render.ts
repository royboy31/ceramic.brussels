/**
 * A newsletter document from the Studio, as the HTML email Mailchimp sends.
 *
 * Pure TypeScript with no imports from Astro, Sanity or the DOM: the Studio
 * preview runs it in the browser and the sending route in the Worker, so the
 * two can never disagree. Everything visual is Lilanga's templates
 * (newsletters/mailchimp/*.html on `newsletter-vip`): the 660 px sheet, the
 * two 330 px "hybrid" columns that stack on a phone with no media query, the
 * ghost tables for Outlook on Windows, Noi Grotesk with Helvetica/Arial
 * behind it. What changed is where the content comes from - Sanity blocks
 * instead of mc:edit regions - so the markup of each block lives in one
 * function below and can be restyled there without touching content.
 *
 * Shape of a newsletter: see src/sanity/schemaTypes/documents/newsletter.ts.
 * A section is a full-width band (header, banner, photo, rule, partners) or
 * a row of one or two columns; a column is a stack of items (label,
 * subtitle, text, button, image, info card, list, offer box, VIP code,
 * figures).
 */
import { TEXT_COLOURS, themeOf, type Theme } from './themes';

export interface RenderOptions {
  projectId: string;
  dataset: string;
  /** Where the site lives; links to the fair and the font files use it. */
  siteUrl?: string;
  /** Studio preview only: a grey box where a picture is still to be chosen. */
  placeholders?: boolean;
  /**
   * Internal: how much wider (or narrower) the text is on a phone than on
   * the desktop sheet where the words are being set; each section sets it.
   */
  phoneDelta?: number;
  /**
   * Settings -> "Headings sent as: Pictures". The text each heading is drawn
   * from goes into `collect`; the drawn pictures come back in `pictures`, by
   * key. A heading with no picture yet stays live text. Set from the document
   * by renderNewsletter, not by the caller.
   */
  asPictures?: boolean;
  collect?: TextSpec[];
  pictures?: Record<string, TextPicture>;
}

/** One piece of branded text to draw as a picture, in CSS pixels. */
export interface TextSpec {
  key: string;
  text: string;
  size: number;
  weight: number;
  color: string;
  /** Solid where the cell is one flat colour (a dark-mode mail app may darken the cell behind it); 'transparent' over a photo or a gradient. */
  bg: string;
  lineHeight: number;
  maxWidth: number;
  align: 'left' | 'center' | 'right';
  spacing: number;
  italic?: boolean;
  underline?: boolean;
  /** The soft shadow of a title over a photo. */
  shadow?: boolean;
  /** A rich-text paragraph: its words in styled runs (text holds them all, for the alt). */
  runs?: TextRun[];
  /** The first letter large over two lines. */
  dropcap?: boolean;
  /** A list item: a bullet, the words set in 18 px. */
  bullet?: boolean;
}
/** Part of a paragraph in one style; unset means the paragraph's own. */
export interface TextRun {
  text: string;
  weight?: number;
  italic?: boolean;
  color?: string;
  size?: number;
  lineHeight?: number;
  /** Highlighter colour behind the words. */
  mark?: string;
  /** Underline: colour and thickness. */
  under?: { color: string; thickness: number };
}
export interface TextPicture {
  src: string;
  width: number;
  height: number;
}

type Any = Record<string, any>;

const SHEET = 660;
const COL = 330;
const PAD = 12;
const FONT = "'Noi Grotesk',Helvetica,Arial,sans-serif";
/** Bold words in a text. */
const BOLD = 600;

/* ------------------------------------------------------------------ text */

export const esc = (s: unknown): string =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Plain text with its line breaks kept: labels and buttons span lines. */
const lines = (s: unknown) => esc(s).replace(/\r?\n/g, '<br>');

/**
 * Only http(s), mailto and Mailchimp merge tags (*|UNSUB|*) make a link;
 * anything else (javascript:, a typo) renders as plain text.
 */
export function safeUrl(url: unknown): string | null {
  const u = String(url ?? '').trim();
  if (/^(https?:\/\/|mailto:)/i.test(u) || /^\*\|[A-Z0-9_:]+\|\*$/.test(u)) return u;
  return null;
}

/* ---------------------------------------------------------------- images */

/**
 * A Sanity CDN address for an image at `width` CSS pixels, twice that for
 * sharp phones. Mail apps cannot negotiate formats, so `auto=format` is out:
 * JPEG for photos, PNG kept as PNG (logos with transparency), and a GIF is
 * sent untouched - resizing it on the CDN would drop its animation.
 */
export function imageUrl(image: Any | undefined, width: number, o: RenderOptions, aspect?: number): string | null {
  const ref: string | undefined = image?.asset?._ref ?? image?.asset?._id;
  const m = ref?.match(/^image-([a-f0-9]+)-(\d+)x(\d+)-(\w+)$/);
  if (!m) return null;
  const [, id, w0, h0, ext] = m;
  const base = `https://cdn.sanity.io/images/${o.projectId}/${o.dataset}/${id}-${w0}x${h0}.${ext}`;
  if (ext === 'gif') return base;
  const W = Number(w0);
  const H = Number(h0);
  const c = image?.crop ?? {};
  let x = Math.round((c.left ?? 0) * W);
  let y = Math.round((c.top ?? 0) * H);
  // From the rounded edges, not a rounded width: x + w must never pass the picture's own size, or the CDN answers 400.
  let w = Math.max(1, Math.min(W, Math.round(W * (1 - (c.right ?? 0)))) - x);
  let h = Math.max(1, Math.min(H, Math.round(H * (1 - (c.bottom ?? 0)))) - y);
  if (aspect && w / h !== aspect) {
    // Cut to the frame's shape around the hotspot (the editor's focus point).
    const hx = (image?.hotspot?.x ?? 0.5) * W;
    const hy = (image?.hotspot?.y ?? 0.5) * H;
    if (w / h > aspect) {
      const nw = Math.round(h * aspect);
      x = Math.round(Math.min(Math.max(hx - nw / 2, x), x + w - nw));
      w = nw;
    } else {
      const nh = Math.round(w / aspect);
      y = Math.round(Math.min(Math.max(hy - nh / 2, y), y + h - nh));
      h = nh;
    }
  }
  const params = new URLSearchParams();
  if (x || y || w !== W || h !== H) params.set('rect', `${x},${y},${w},${h}`);
  params.set('w', String(Math.min(width * 2, w)));
  params.set('fit', 'max');
  params.set('fm', ext === 'png' ? 'png' : 'jpg');
  if (ext !== 'png') params.set('q', '82');
  return `${base}?${params.toString().replace(/%2C/g, ',')}`;
}

function img(image: Any | undefined, width: number, o: Theme, opts: RenderOptions, link?: string, aspect?: number, fluid = true): string {
  const src = imageUrl(image, width, opts, aspect);
  const alt = esc(image?.alt ?? '');
  if (!src) {
    if (!opts.placeholders) return '';
    return `<div style="box-sizing:border-box;width:100%;max-width:${width}px;padding:44px 16px;background-color:#c9c9c9;color:#333333;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:140%;text-align:center;">Choose a picture${alt ? `<br>${alt}` : ''}</div>`;
  }
  // Fluid: the column's width, and the whole width on a phone. Otherwise a
  // set width (a part of the column, a logo), never wider than the screen.
  const tag = fluid
    ? `<img class="img-fluid" src="${esc(src)}" width="${width}" alt="${alt}" style="width:100%;max-width:${width}px;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:${o.text};">`
    : `<img src="${esc(src)}" width="${width}" alt="${alt}" style="width:${width}px;max-width:100%;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:${o.text};">`;
  const href = safeUrl(link);
  return href ? `<a href="${esc(href)}">${tag}</a>` : tag;
}

/* ------------------------------------------------------------ rich text */

/**
 * Sanity rich text (the `nlRichText` type) as email HTML. The styling
 * controls are names, as on the site: the theme decides what "highlight"
 * or "yellow underline" look like, so a theme change restyles every
 * newsletter already written.
 */
export function richText(blocks: Any[] | undefined, t: Theme, pic?: { o: RenderOptions; width: number; ink: string }): string {
  if (!Array.isArray(blocks)) return '';
  const drawn = pic?.o.asPictures ? pic : undefined;
  const out: string[] = [];
  let list: string[] | null = null;
  const flush = () => {
    if (list) out.push(`<ul style="margin:0 0 12px;padding:0 0 0 18px;">${list.join('')}</ul>`);
    list = null;
  };
  for (const block of blocks) {
    if (block?._type !== 'block') continue;
    const defs: Any[] = block.markDefs ?? [];
    let html = (block.children ?? [])
      .map((span: Any) => {
        let s = lines(span.text);
        for (const mark of span.marks ?? []) s = applyMark(s, mark, defs, t);
        return s;
      })
      .join('');
    if (block.style === 'dropcap') {
      // First letter large over two lines, as in the campaigns. Outlook gets
      // an ordinary letter (the mso rule in the head).
      html = html.replace(/^((?:<[^>]+>)*)([^<&\s]|&[a-z]+;)/i, `$1<span class="dropcap">$2</span>`);
    }
    const asPicture = drawn && paragraph(block, defs, t, drawn.ink, drawn.width);
    if (asPicture) {
      const [spec, href] = asPicture;
      if (block.listItem) {
        flush();
        out.push(`<div style="margin:0 0 4px;">${branded(`<ul style="margin:0;padding:0 0 0 18px;"><li>${html}</li></ul>`, spec, drawn.o, href)}</div>`);
        continue;
      }
      flush();
      out.push(`<p${paragraphStyle(block.style, t)}>${branded(html || '&nbsp;', spec, drawn.o, href)}</p>`);
      continue;
    }
    if (block.listItem) {
      list ??= [];
      list.push(`<li style="margin:0 0 4px;">${html}</li>`);
      continue;
    }
    flush();
    out.push(`<p${paragraphStyle(block.style, t)}>${html || '&nbsp;'}</p>`);
  }
  flush();
  return out.join('\n');
}

/** Large and Small as a share of the text size, when a text block sets its own. */
const bigOf = (t: Theme) => (t.sized ? Math.round(t.textSize * 1.25) : 18);
const smallOf = (t: Theme) => (t.sized ? Math.round(t.textSize * 0.75) : 12);

/** A paragraph's look: the stylesheet's classes, or - in a sized block - its own sizes. */
function paragraphStyle(style: string | undefined, t: Theme): string {
  if (style === 'italic') return ' style="font-style:italic;"';
  if (style !== 'big' && style !== 'small') return '';
  if (!t.sized) return ` class="${style}"`;
  return ` style="font-size:${style === 'big' ? bigOf(t) : smallOf(t)}px;${style === 'big' ? `line-height:${t.textLineHeight};` : ''}"`;
}

const percent = (lh: string, size: number) => (/%$/.test(lh) ? (size * parseFloat(lh)) / 100 : Number(lh) > 0 ? size * Number(lh) : size * 1.4);

/**
 * A paragraph as a picture spec, and the one address it links to; null when
 * it cannot be one picture: links to two places (a picture is one link).
 */
function paragraph(block: Any, defs: Any[], t: Theme, ink: string, width: number): [Omit<TextSpec, 'key'>, string | null] | null {
  const base = block.style === 'big' ? bigOf(t) : block.style === 'small' ? smallOf(t) : t.textSize;
  // .small keeps the text's line height (a percentage inherits as pixels); .big has its own, unless the block is sized.
  const lineHeight = block.style === 'big' ? (t.sized ? percent(t.textLineHeight, bigOf(t)) : 18 * 1.4) : percent(t.textLineHeight, t.textSize);
  const hrefs = new Set<string>();
  const runs: TextRun[] = (block.children ?? []).map((span: Any) => {
    const run: TextRun = { text: String(span.text ?? '') };
    for (const mark of span.marks ?? []) {
      // 600, the heaviest cut short of the 900 of the titles: Noi Grotesk has no 700, and asked for one a browser draws the 900 (Félicie, 30 Dec: bold text was hardly readable).
      if (mark === 'strong') run.weight = BOLD;
      else if (mark === 'em') run.italic = true;
      else if (mark === 'highlight') Object.assign(run, { mark: t.highlight, color: t.highlightText });
      else if (mark === 'yellowUnderline') run.under = { color: t.highlight, thickness: 3 };
      else {
        const def = defs.find((d) => d._key === mark);
        if (def?._type === 'link') {
          const href = safeUrl(def.href);
          if (href) {
            hrefs.add(href);
            run.color = t.text;
            run.under ??= { color: t.text, thickness: 1 };
          }
        } else if (def?._type === 'textColour') {
          const colour = TEXT_COLOURS[def.colour]?.value(t);
          if (colour) run.color = colour;
        } else if (def?._type === 'textSize') {
          const size = Number(def.size);
          if (size >= 9 && size <= 60) Object.assign(run, { size, lineHeight: size * 1.2 });
        }
      }
    }
    return run;
  });
  if (hrefs.size > 1) return null;
  const text = runs.map((r) => r.text).join('');
  return [
    ts(text, base, 400, ink, ground(t), lineHeight, width, {
      runs,
      italic: block.style === 'italic' || undefined,
      dropcap: block.style === 'dropcap' || undefined,
      bullet: block.listItem ? true : undefined,
      align: t.align ?? (t.centre ? 'center' : 'left'),
    }),
    [...hrefs][0] ?? null,
  ];
}

function applyMark(s: string, mark: string, defs: Any[], t: Theme): string {
  switch (mark) {
    case 'strong':
      return `<strong style="font-weight:${BOLD};">${s}</strong>`;
    case 'em':
      return `<em>${s}</em>`;
    case 'highlight':
      return `<span class="mark" style="background-color:${t.highlight};color:${t.highlightText};padding:0 3px;">${s}</span>`;
    case 'yellowUnderline':
      return `<span class="yellow-underline" style="text-decoration:underline;text-decoration-color:${t.highlight};text-decoration-thickness:3px;text-underline-offset:3px;">${s}</span>`;
  }
  const def = defs.find((d) => d._key === mark);
  if (def?._type === 'link') {
    const href = safeUrl(def.href);
    return href ? `<a href="${esc(href)}" style="color:${t.text};text-decoration:underline;">${s}</a>` : s;
  }
  if (def?._type === 'textColour') {
    const colour = TEXT_COLOURS[def.colour]?.value(t);
    return colour ? `<span style="color:${colour};">${s}</span>` : s;
  }
  if (def?._type === 'textSize') {
    const size = Number(def.size);
    return size >= 9 && size <= 60 ? `<span style="font-size:${size}px;line-height:120%;">${s}</span>` : s;
  }
  return s;
}

/* ---------------------------------------------- headings as pictures */

/** Two FNV-1a hashes of what the picture shows: same words, same look, same key. */
function keyOf(spec: Omit<TextSpec, 'key'>): string {
  const extra = spec.italic || spec.underline || spec.shadow ? [spec.italic ? 1 : 0, spec.underline ? 1 : 0, spec.shadow ? 1 : 0] : [];
  if (spec.runs || spec.dropcap || spec.bullet) extra.push(JSON.stringify([spec.runs ?? null, spec.dropcap ? 1 : 0, spec.bullet ? 1 : 0]) as never);
  // A paragraph with slanted words is drawn with room for the slant since 1 Jan 2027: a new name, so a picture stored before is not reused.
  if (spec.runs && (spec.italic || spec.runs.some((r) => r.italic))) extra.push('lean' as never);
  const s = JSON.stringify(['v1', spec.text, spec.size, spec.weight, spec.color, spec.bg, spec.lineHeight, spec.maxWidth, spec.align, spec.spacing, ...extra]);
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 0x01000193);
    b = Math.imul(b ^ s.charCodeAt(i), 0x811c9dc5);
  }
  return `nlt-${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

/**
 * Live text, or - on a newsletter sent as pictures - its picture, with the
 * live text kept for Outlook on Windows only (it reads `[if mso]`, every
 * other app reads the other half). So Outlook, the one app that blocks
 * pictures by default, never shows a "download pictures" box in place of a
 * heading. Elsewhere, pictures blocked, the alt text is the words in the
 * heading's colour and size. A merge tag (*|FNAME|*) must stay text.
 */
function branded(live: string, spec: Omit<TextSpec, 'key'>, o: RenderOptions, href?: string | null, fixed = false, onPhone?: Partial<TextSpec>): string {
  if (!o.asPictures || !spec.text.trim() || spec.text.includes('*|')) return live;
  // A phone stacks the columns and changes the margins, so the text has
  // another width there. A paragraph is redrawn at it, so its lines break
  // as live text's would and it fills the column; small words across the
  // whole sheet too, which would otherwise shrink past reading.
  const phoneWidth = Math.max(40, Math.round(spec.maxWidth + (o.phoneDelta ?? PHONE - SHEET + 2 * PAD)));
  // A title the stylesheet resizes on a phone (onPhone) is drawn again at that size.
  const phone = onPhone
    ? { ...spec, ...onPhone, maxWidth: phoneWidth }
    : (spec.runs && Math.abs(phoneWidth - spec.maxWidth) > 8) ||
        // A heading with more room on a phone (a column gone full width) may unwrap; small words squeezed would shrink.
        (!spec.runs && (phoneWidth > spec.maxWidth + 8 || (spec.size < 24 && spec.maxWidth > phoneWidth + 20)))
      ? { ...spec, maxWidth: phoneWidth }
      : null;
  // A phone copy narrower than this would be a mistake in the widths above, not a layout.
  if (phone && phone.maxWidth < 200) return branded(live, spec, { ...o, phoneDelta: 0 }, href, fixed);
  const desk = picture(spec, o, href, fixed);
  const small = phone && picture(phone, o, href, fixed);
  if (!desk || (phone && !small)) return live;
  const shown = small
    ? // Spans, not divs: the pair often sits in a <p>, which a div would end.
      `<span class="pic-desk" style="display:block;">${desk}</span><span class="pic-phone" style="display:none;max-height:0;overflow:hidden;">${small}</span>`
    : desk;
  return `<!--[if mso]>${live}<![endif]--><!--[if !mso]><!-->${shown}<!--<![endif]-->`;
}

/** On a phone the phone-width pictures take over (Pictures only: Text mode's HTML is as it was). */
const PHONE_PICTURES = `    .pic-desk { display: none !important; }
    .pic-phone { display: block !important; max-height: none !important; overflow: visible !important; }
`;

/** Text width on a phone: 375 less the 20 px a side of .col-pad. */
const PHONE = 335;
const PHONE_SHEET = 375;

function picture(spec: Omit<TextSpec, 'key'>, o: RenderOptions, href?: string | null, fixed = false): string | null {
  const full: TextSpec = { ...spec, key: keyOf(spec) };
  if (o.collect && !o.collect.some((s) => s.key === full.key)) o.collect.push(full);
  const p = o.pictures?.[full.key];
  if (!p) return null;
  const alt = esc(spec.text).replace(/\r?\n/g, ' ');
  let tag = `<img src="${esc(p.src)}" width="${p.width}" height="${p.height}" alt="${alt}" style="display:block;${spec.align === 'center' ? 'margin:0 auto;' : spec.align === 'right' ? 'margin:0 0 0 auto;' : ''}width:${p.width}px;max-width:${fixed ? 'none' : '100%'};height:auto;border:0;font-family:Helvetica,Arial,sans-serif;font-size:${spec.size}px;font-weight:${spec.weight >= 600 ? 'bold' : 'normal'};${spec.italic ? 'font-style:italic;' : ''}line-height:${spec.lineHeight}px;color:${spec.color};">`;
  if (href) tag = `<a href="${esc(href)}" style="text-decoration:none;color:${spec.color};">${tag}</a>`;
  return tag;
}

/** A spec with the usual defaults: plain, left, no letter spacing. */
function ts(text: unknown, size: number, weight: number, color: string, bg: string, lineHeight: number, maxWidth: number, extra: Partial<TextSpec> = {}): Omit<TextSpec, 'key'> {
  return { text: String(text ?? ''), size, weight, color, bg: bg || '#ffffff', lineHeight: Math.round(lineHeight), maxWidth: Math.max(40, Math.floor(maxWidth)), align: 'left', spacing: 0, ...extra };
}

/** The colour behind an item: its row's band, else the sheet. */
const ground = (t: Theme) => t.ground || t.sheet;

/* ------------------------------------------------- the Style fields */

/*
 * Félicie, 2026-12-15: exact sizes, weights, alignment, spacing, button
 * shapes and widths, set on each item's Style group. Every one is optional;
 * empty, an item is drawn exactly as before.
 */
type Align = 'left' | 'center' | 'right';
const ALIGNS: string[] = ['left', 'center', 'right'];
/** An item's own alignment, else its row's. */
const alignOf = (it: Any, t: Theme): Align => (ALIGNS.includes(it?.align) ? it.align : (t.align ?? (t.centre ? 'center' : 'left')));
/** A number typed in a Style field, or undefined when empty or out of range. */
function num(v: unknown, min: number, max: number): number | undefined {
  if (v === '' || v == null) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
}
/** The weights the newsletter loads Noi Grotesk in. */
const weightOf = (v: unknown, fallback: number) => ([400, 500, 600, 900].includes(Number(v)) ? Number(v) : fallback);
/** Compact, normal or airy: the item's vertical padding scaled. */
const spaced = (s: unknown, px: number) => Math.round(px * (s === 'none' ? 0 : s === 'compact' ? 0.45 : s === 'airy' ? 1.6 : 1));
/** An item's padding with its own "Space below", when it sets one. */
const padded = (it: Any, pad: string) => {
  const below = num(it?.below, 0, 80);
  return below === undefined ? pad : pad.replace(/\S+$/, `${below}px`);
};

/**
 * Words on the left, hours or dates on the right, on one line (her ticketing
 * design: the info cards, the exhibition pass). The right side stays on one
 * line when it takes at most 60% of the width; the left side wraps. Hours
 * and dates run about 0.46 of their size a character in Noi Grotesk.
 */
function sideBySide(left: (w: number) => string, right: string, size: number, width: number, t: Theme, draw: (w: number) => string, leftType: string): string {
  const longest = Math.max(0, ...right.split(/\r?\n/).map((l) => l.trim().length));
  const table = (cells: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cells}</tr></table>`;
  if (!longest) return table(`<td align="left" valign="top" style="text-align:left;${leftType}">${left(width)}</td>`);
  const wanted = Math.ceil(longest * size * 0.5) + 4;
  const room = Math.min(wanted, Math.floor(width * 0.6));
  return table(`<td align="left" valign="top" style="text-align:left;padding-right:8px;${leftType}">${left(width - room - 8)}</td><td align="right" valign="top" width="${room}" style="width:${room}px;text-align:right;${wanted <= room ? 'white-space:nowrap;' : ''}font-family:${FONT};font-size:${size}px;line-height:118%;color:${t.text};">${draw(room)}</td>`);
}

/* ------------------------------------------------------------- items */

/** The small logo beside a button, and alone when no button is above it. */
const SMALL = 105;
function smallImage(it: Any, t: Theme, o: RenderOptions): string {
  const src = imageUrl(it.image, SMALL, o, it.aspect ? Number(it.aspect) : undefined);
  if (!src) return o.placeholders ? img(it.image, SMALL, t, o) : '';
  // Not .img-fluid: it stays small on a phone.
  const tag = `<img src="${esc(src)}" width="${SMALL}" alt="${esc(it.image?.alt ?? '')}" style="width:${SMALL}px;max-width:${SMALL}px;font-family:Helvetica,Arial,sans-serif;font-size:11px;color:${t.text};">`;
  const href = safeUrl(it.url);
  return href ? `<a href="${esc(href)}">${tag}</a>` : tag;
}

/** A button on the left and the small picture that follows it on the right. */
function buttonAndImage(b: Any, pic: Any, t: Theme, o: RenderOptions): string {
  const small = smallImage(pic, t, o);
  if (!small) return item(b, 0, t, o);
  return `<tr><td class="col-pad" style="padding:${padded(b, `4px ${PAD}px 20px`)};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td valign="middle" align="left">${button(b, t, o, 'left')}</td><td valign="middle" align="right" width="${SMALL}" style="width:${SMALL}px;">${small}</td></tr></table></td></tr>`;
}

/** A list's styled lines (bold, italic, links): its paragraphs with words in them, or undefined when there are none. */
function filled(blocks: unknown): Any[] | undefined {
  const used = (Array.isArray(blocks) ? blocks : []).filter((b: Any) => b?._type === 'block' && (b.children ?? []).some((c: Any) => String(c.text ?? '').trim()));
  return used.length ? used : undefined;
}

/** One styled line of a list: a paragraph without paragraph styles, behind its arrow. */
function styledLine(source: Any, lead: string, t: Theme, width: number, o: RenderOptions): string {
  const block: Any = { ...source, style: 'normal', listItem: undefined, children: [...(lead ? [{ _type: 'span', text: lead, marks: [] }] : []), ...(source.children ?? [])] };
  const defs: Any[] = block.markDefs ?? [];
  const html = block.children.map((span: Any) => (span.marks ?? []).reduce((h: string, mark: string) => applyMark(h, mark, defs, t), lines(span.text))).join('');
  const drawn = o.asPictures && paragraph(block, defs, t, t.text, width);
  return drawn ? branded(html, drawn[0], o, drawn[1]) : html;
}

/** What goes inside a column, at `width` px of content. */
function item(it: Any, width: number, t: Theme, o: RenderOptions): string {
  const cell = (inner: string, pad = `0 ${PAD}px 14px`, a: Align = alignOf({}, t)) =>
    `<tr><td class="col-pad"${a !== 'left' ? ` align="${a}"` : ''} style="padding:${padded(it, pad)};${a !== 'left' ? `text-align:${a};` : ''}">${inner}</td></tr>`;
  switch (it?._type) {
    case 'nlLabel': {
      const bg = it.accent ? t.accent : t.labelBg;
      const ink = it.accent ? '#000000' : t.labelText;
      const size = num(it.size, 9, 48) ?? t.labelSize;
      const weight = weightOf(it.weight, 500);
      const a = alignOf(it, t);
      const words = branded(
        lines(it.text),
        { text: String(it.text ?? '').toUpperCase(), size, weight, color: ink, bg, lineHeight: Math.round(size * 1.2), maxWidth: width - 10, align: a, spacing: 0.2 },
        o,
      );
      // "As wide as its words": a short bar, placed by the alignment.
      const table =
        it.fit === 'fit'
          ? `<table role="presentation"${a !== 'left' ? ` align="${a}"` : ''} cellpadding="0" cellspacing="0" border="0">`
          : '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">';
      return cell(
        `${table}<tr><td class="label" style="background-color:${bg};color:${ink};font-family:${FONT};font-size:${size}px;font-weight:${weight};padding:3px 5px 2px;${a !== 'left' ? `text-align:${a};` : ''}text-transform:uppercase;letter-spacing:0.2px;line-height:120%;">${words}</td></tr></table>`,
        `8px ${PAD}px 12px`,
        a,
      );
    }
    case 'nlSubtitle': {
      const size = num(it.size, 9, 60) ?? t.subtitleSize;
      const weight = weightOf(it.weight, 600);
      const a = alignOf(it, t);
      const dot = it.dot === false ? '' : ' \u25CF';
      const words = branded(
        `${lines(it.text)}${it.dot === false ? '' : ' &#9679;'}`,
        ts(`${it.text ?? ''}${dot}`, size, weight, t.subtitle, ground(t), size * 1.2, width, { italic: !it.upright, align: a }),
        o,
      );
      return cell(
        `<div class="subtitle" style="color:${t.subtitle};font-family:${FONT};font-size:${size}px;font-weight:${weight};font-style:${it.upright ? 'normal' : 'italic'};line-height:120%;">${words}</div>`,
        `2px ${PAD}px 10px`,
        a,
      );
    }
    case 'nlHeadline': {
      const size = num(it.size, 10, 90) ?? Number(t.headlineSize);
      const weight = weightOf(it.weight, 900);
      const lh = num(it.lineHeight, 90, 250) ?? 118;
      const a = alignOf(it, t);
      // On a phone a headline over 22 px comes down to 22 (.headline); a smaller one keeps its size.
      const shrinks = size > 22;
      const words = branded(
        lines(it.text),
        { text: String(it.text ?? ''), size, weight, color: t.headline, bg: ground(t), lineHeight: Math.round((size * lh) / 100), maxWidth: width, align: a, spacing: 0 },
        o,
        null,
        false,
        shrinks ? { size: 22, lineHeight: Math.round((22 * lh) / 100) } : undefined,
      );
      return cell(
        `<div${shrinks ? ' class="headline"' : ''} style="color:${t.headline};font-family:${FONT};font-size:${size}px;font-weight:${weight};line-height:${lh}%;">${words}</div>`,
        `20px ${PAD}px 16px`,
        a,
      );
    }
    case 'nlText': {
      const size = num(it.size, 9, 40);
      const lh = num(it.lineHeight, 90, 250);
      const a = alignOf(it, t);
      const tt: Theme = { ...t, ...(size ? { textSize: size, sized: true } : {}), ...(lh ? { textLineHeight: `${lh}%` } : {}), align: a };
      return cell(
        `<div class="text" style="color:${tt.text};font-family:${FONT};font-size:${tt.textSize}px;line-height:${tt.textLineHeight};">${richText(it.body, tt, { o, width, ink: tt.text })}</div>`,
        undefined,
        a,
      );
    }
    case 'nlImage': {
      const small = it.width === 'small';
      const pct = small ? undefined : num(it.width, 10, 99);
      const a = alignOf(it, t);
      const aspect = it.aspect ? Number(it.aspect) : undefined;
      const tag = small ? smallImage(it, t, o) : img(it.image, pct ? Math.round((width * pct) / 100) : width, t, o, it.url, aspect, !pct);
      const credit = it.image?.credit ? `<div style="padding-top:4px;font-family:${FONT};font-size:10px;color:${t.text};opacity:0.75;">${esc(it.image.credit)}</div>` : '';
      if (!tag) return '';
      // A picture narrower than its column sits where the alignment puts it.
      const placed = small || pct ? `<table role="presentation"${a !== 'left' ? ` align="${a}"` : ''} cellpadding="0" cellspacing="0" border="0"><tr><td>${tag}${credit}</td></tr></table>` : tag + credit;
      return cell(placed, `8px ${PAD}px 18px`, a);
    }
    case 'nlButton': {
      const a: Align = it.align === 'left' || it.align === 'right' ? it.align : 'center';
      return cell(button(it, t, o, a), `4px ${PAD}px 20px`, a);
    }
    case 'nlInfoCard':
      return cell(infoCard(it, t, o, width), `8px ${PAD}px 20px`);
    case 'nlList': {
      const size = num(it.size, 9, 40) ?? t.textSize;
      const lh = num(it.lineHeight, 90, 250) ?? 140;
      const ruled = it.lines !== 'none';
      const arrow = it.arrow !== 'none';
      const a = alignOf(it, t);
      const pv = spaced(it.spacing, 7);
      // "Under the words": the arrow in a cell of its own, so a second line
      // starts under the first word (left-aligned lists only).
      const hang = it.indent === 'hang' && arrow && a === 'left' ? Math.round(size * 1.3) : 0;
      const lead = arrow && !hang;
      const look = { ...t, textSize: size, textLineHeight: `${lh}%`, sized: true, align: a };
      const plainLine = (li: string) =>
        branded(`${lead ? '&#8600; ' : ''}${esc(li)}`, ts(`${lead ? '\u2198 ' : ''}${li ?? ''}`, size, 400, t.text, ground(t), size * (lh / 100), width - hang, { align: a }), o);
      const entries: string[] = filled(it.rich) ? filled(it.rich)!.map((b) => styledLine(b, lead ? '\u2198 ' : '', look, width - hang, o)) : (it.items ?? []).map(plainLine);
      return cell(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${entries
          .map((words, i, all) => {
            const rules = ruled ? `border-top:1px solid ${t.line};${i === all.length - 1 ? `border-bottom:1px solid ${t.line};` : ''}` : '';
            const type = `font-family:${FONT};font-size:${size}px;line-height:${lh}%;color:${t.text};`;
            const mark = hang ? `<td valign="top" width="${hang}" style="width:${hang}px;${rules}padding:${pv}px 0;${type}">${branded('&#8600;', ts('\u2198', size, 400, t.text, ground(t), size * (lh / 100), hang), o, null, true)}</td>` : '';
            return `<tr>${mark}<td style="${rules}padding:${pv}px 0;${a !== 'left' ? `text-align:${a};` : ''}${type}">${words}</td></tr>`;
          })
          .join('')}</table>`,
        `0 ${PAD}px 20px`,
        a,
      );
    }
    case 'nlShows': {
      // The exhibition pass: a bar with the show, under it the venue and its dates.
      const size = num(it.size, 9, 40) ?? t.textSize;
      const bar = it.bar === 'none' ? '' : it.bar === 'accent' ? t.accent : t.highlight;
      const ink = bar ? '#000000' : t.text;
      const behind = bar || ground(t);
      const gap = spaced(it.spacing, 6);
      const type = `font-family:${FONT};font-size:${size}px;line-height:118%;`;
      const rows = (it.items ?? []).map((show: Any, i: number) => {
        const href = safeUrl(show.url);
        const name = String(show.name ?? '').trim();
        const title = String(show.title ?? '').trim();
        const between = name && title ? ' ' : '';
        const link = (html: string, color: string) => (href ? `<a href="${esc(href)}" style="color:${color};text-decoration:none;">${html}</a>` : html);
        const runs: TextRun[] = [...(name ? [{ text: name + between }] : []), ...(title ? [{ text: title, italic: true }] : [])];
        const heading = runs.length
          ? `<tr><td align="left" style="${bar ? `background-color:${bar};` : ''}text-align:left;padding:${bar ? '1px 3px' : '0'};${type}font-weight:600;color:${ink};">${branded(link(`${esc(name)}${between}${title ? `<em>${esc(title)}</em>` : ''}`, ink), ts(name + between + title, size, 600, ink, behind, size * 1.18, width - (bar ? 6 : 0), { runs }), o, href)}</td></tr>`
          : '';
        const venue = String(show.venue ?? '');
        const dates = String(show.dates ?? '');
        const where =
          venue || dates
            ? `<tr><td>${sideBySide(
                (w) => branded(link(lines(venue), t.text), ts(venue, size, 400, t.text, ground(t), size * 1.18, w), o, href),
                dates, size, width, t,
                (w) => branded(lines(dates), ts(dates, size, 400, t.text, ground(t), size * 1.18, w, { align: 'right' }), o, null, true),
                `${type}color:${t.text};`,
              )}</td></tr>`
            : '';
        const space = (h: number) => (h ? `<tr><td style="height:${h}px;font-size:0;line-height:${h}px;">&nbsp;</td></tr>` : '');
        return `${i ? space(gap) : ''}${heading}${heading && where ? space(gap) : ''}${where}`;
      });
      return cell(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.join('')}</table>`, `0 ${PAD}px 20px`, 'left');
    }
    case 'nlOffer':
      return cell(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:${it.accent ? `3px dotted ${t.accent}` : `2px dotted ${t.line}`};">
          ${it.title ? `<tr><td align="${it.accent ? 'left' : 'right'}" style="padding:${it.accent ? '6px 10px 2px' : '12px 10px 6px'};font-family:${FONT};font-size:${it.accent ? 17 : 19}px;font-weight:600;font-style:italic;color:${it.accent ? t.accent : t.subtitle};">${branded(lines(it.title), ts(it.title, it.accent ? 17 : 19, 600, it.accent ? t.accent : t.subtitle, ground(t), (it.accent ? 17 : 19) * 1.2, width - 24, { italic: true, align: it.accent ? 'left' : 'right' }), o)}</td></tr>` : ''}
          <tr><td class="text" style="padding:0 10px 10px;color:${it.accent ? t.accent : t.text};font-family:${FONT};font-size:${t.textSize}px;line-height:${t.textLineHeight};">${richText(it.body, t, { o, width: width - 26, ink: it.accent ? t.accent : t.text })}</td></tr>
          ${it.button?.label ? `<tr><td align="center" style="padding:4px 10px 18px;">${button(it.button, t, o)}</td></tr>` : ''}
        </table>`,
        `8px ${PAD}px 20px`,
      );
    case 'nlVipCode':
      // A merge field: Mailchimp prints each guest's own code here.
      return cell(
        `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td style="background-color:${t.labelBg};color:${t.labelText};padding:2px 4px 1px;font-family:${FONT};font-size:19px;font-weight:600;">${branded(lines(it.label || 'Your VIP code:'), ts(it.label || 'Your VIP code:', 19, 600, t.labelText, t.labelBg, 23, width - 8), o)}</td></tr></table>
         <div style="padding-top:7px;font-family:${FONT};font-size:15px;font-weight:600;letter-spacing:1px;color:${t.text};">*|VIPCODE|*</div>`,
        `20px ${PAD}px 20px`,
        'center',
      );
    case 'nlFigures':
      return cell(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${(it.items ?? [])
          .map(
            (f: Any) =>
              `<tr><td style="padding:0 0 8px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${t.line};"><tr><td valign="bottom" style="padding:8px 4px 8px 10px;white-space:nowrap;font-family:${FONT};color:${t.text};font-size:40px;line-height:100%;letter-spacing:-0.5px;">${branded(esc(f.number), ts(f.number, 40, 400, t.text, ground(t), 40, width / 2, { spacing: -0.5 }), o, null, true)}</td><td align="right" valign="bottom" style="padding:8px 10px 11px 4px;font-family:${FONT};color:${t.text};font-size:16.5px;line-height:110%;">${branded(esc(f.text), ts(f.text, 16.5, 400, t.text, ground(t), 18, width / 2 - 20, { align: 'right' }), o)}</td></tr></table></td></tr>`,
          )
          .join('')}</table>`,
        `8px ${PAD}px 12px`,
      );
    default:
      return '';
  }
}

/**
 * The button: filled or outlined, in the shape its Style picks (an oval and
 * slightly rounded corners when none is picked). Outlook on Windows ignores
 * border-radius, so there every shape is a rectangle.
 */
function button(b: Any, t: Theme, o: RenderOptions, align: Align = 'center'): string {
  const href = safeUrl(b.url) ?? '#';
  const outline = b.style === 'outline';
  const size = num(b.size, 10, 30) ?? 15;
  const radius =
    b.shape === 'pill' ? '999px'
    : b.shape === 'square' ? '0'
    : b.shape === 'rounded' ? `${num(b.radius, 0, 60) ?? 8}px`
    : b.shape === 'oval' ? '50%'
    : outline ? '8px' : '50%';
  // The padding grows with the words: 11 x 24 (filled) and 8 x 18 (outlined) at 15 px.
  const pad = outline ? `${Math.round(size * 0.53)}px ${Math.round(size * 1.2)}px` : `${Math.round(size * 0.73)}px ${Math.round(size * 1.6)}px`;
  // Its own colour: yellow (Style), else the second colour when ticked, else the template's.
  const tint = b.colour === 'highlight' ? t.highlight : b.accent ? t.accent : '';
  const td = outline
    ? `border:1px solid ${tint || t.line};border-radius:${radius};padding:${pad};${tint ? `background-color:${tint};` : ''}`
    : `background-color:${tint || t.buttonBg};border-radius:${radius};padding:${pad};`;
  const ink = tint ? '#000000' : outline ? t.text : t.buttonText;
  const fill = tint || (outline ? ground(t) : t.buttonBg);
  // The shape stays code; only the words become a picture.
  const words = branded(
    `<a href="${esc(href)}" style="color:${ink};font-family:${FONT};font-size:${size}px;font-weight:600;line-height:115%;text-decoration:none;">${lines(b.label)}</a>`,
    { text: String(b.label ?? ''), size, weight: 600, color: ink, bg: fill, lineHeight: Math.round(size * 1.15), maxWidth: 560, align: 'center', spacing: 0 },
    o,
    href,
  );
  return `<table role="presentation"${align === 'left' ? '' : ` align="${align}"`} cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;display:inline-table;"><tr><td class="${outline ? 'button-outline' : 'pill'}" align="center" style="${td}">${words}</td></tr></table>`;
}

function infoCard(c: Any, base: Theme, o: RenderOptions, width: number): string {
  // Filled: black on the second colour, as Basel's.
  const t: Theme = c.filled ? { ...base, line: '#000000', text: '#000000' } : base;
  const bg = c.filled ? t.accent : ground(base);
  const inner = width - 22;
  const titleSize = num(c.titleSize, 9, 40) ?? 17;
  const keySize = num(c.keySize, 9, 40) ?? 16;
  const valueSize = num(c.valueSize, 9, 40) ?? 13;
  const titleAlign: Align = ALIGNS.includes(c.titleAlign) ? c.titleAlign : 'right';
  // A key that fits on one line keeps its leader line; a longer one wraps
  // and drops it. Kept on one line, "VIP & media preview (upon invitation
  // only)" pushed a half-width card under the photo beside it (Félicie,
  // 2026-12-15). Noi Grotesk semibold runs about 0.58 of its size a character.
  const fits = (key: unknown) => String(key ?? '').trim().length * keySize * 0.58 <= inner - 40;
  const keyLh = Math.round(keySize * 1.2);
  const keyWeight = weightOf(c.keyWeight, 600);
  const titleWeight = weightOf(c.titleWeight, 500);
  const asTyped = c.titleCase === 'asis';
  const title = asTyped ? String(c.title ?? '') : String(c.title ?? '').toUpperCase();
  const keyType = `font-family:${FONT};font-size:${keySize}px;font-weight:${keyWeight};color:${t.text};line-height:120%;`;
  // "On the right": name and value on one line, a line between the rows if asked.
  const side = (r: Any, i: number) => {
    const pad = spaced(c.spacing, 3);
    const rule = c.lines === 'between' && i > 0;
    return `<tr><td style="${rule ? `border-top:1px solid ${t.line};` : ''}padding:${pad + (rule ? 2 : 0)}px 0 ${pad}px;">${sideBySide(
      (w) => branded(esc(r.key), ts(r.key, keySize, keyWeight, t.text, bg, keySize * 1.18, w), o),
      String(r.value ?? ''), valueSize, inner, t,
      (w) => branded(lines(r.value), ts(r.value, valueSize, 400, t.text, bg, valueSize * 1.18, w, { align: 'right' }), o, null, true),
      keyType.replace('line-height:120%', 'line-height:118%'),
    )}</td></tr>`;
  };
  const rows = c.layout === 'side' ? (c.rows ?? []).map(side).join('') : (c.rows ?? [])
    .map(
      (r: Any) =>
        `<tr><td style="padding:${spaced(c.spacing, 5)}px 0 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${
          fits(r.key)
            ? `<td style="white-space:nowrap;padding-right:6px;${keyType}">${branded(esc(r.key), ts(r.key, keySize, keyWeight, t.text, bg, keyLh, inner - 40), o, null, true)}</td><td width="100%" valign="bottom" style="padding-bottom:${Math.round(keySize * 0.3)}px;"><div style="border-bottom:1px solid ${t.line};height:1px;font-size:1px;line-height:1px;">&nbsp;</div></td>`
            : `<td style="${keyType}">${branded(esc(r.key), ts(r.key, keySize, keyWeight, t.text, bg, keyLh, inner), o)}</td>`
        }</tr></table></td></tr>
         <tr><td style="padding:1px 0 ${spaced(c.spacing, 6)}px;font-family:${FONT};font-size:${valueSize}px;color:${t.text};line-height:140%;">${branded(lines(r.value), ts(r.value, valueSize, 400, t.text, bg, valueSize * 1.4, inner), o)}</td></tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="${c.filled ? `background-color:${t.accent};` : `border:1px solid ${t.line};`}"><tr><td style="padding:${spaced(c.spacing, 12)}px 10px ${spaced(c.spacing, 14)}px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    ${c.title ? `<tr><td align="${titleAlign}" style="padding-bottom:${spaced(c.spacing, 8)}px;font-family:${FONT};font-size:${titleSize}px;font-weight:${titleWeight};color:${t.text};text-decoration:underline;text-underline-offset:3px;${asTyped ? '' : 'text-transform:uppercase;'}">${branded(esc(c.title), ts(title, titleSize, titleWeight, t.text, bg, Math.round(titleSize * 1.24), inner, { underline: true, align: titleAlign }), o)}</td></tr>` : ''}
    ${rows}
    ${c.note ? `<tr><td align="center" style="padding-top:6px;"><table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr><td style="border:2px dotted ${t.line};border-radius:40px;padding:4px 14px;font-family:${FONT};font-size:16px;font-weight:600;color:${t.text};">${branded(esc(c.note), ts(c.note, 16, 600, t.text, bg, 19, inner - 36), o)}</td></tr></table></td></tr>` : ''}
  </table></td></tr></table>`;
}

/* ----------------------------------------------------------- sections */

const BG = (t: Theme, name?: string) => (name === 'highlight' ? t.highlight : name === 'accent' ? t.accent : name === 'header' ? t.header : '');

/** Words on a yellow or ochre row are black, whatever the template (the VIP one is white on black). */
const onColour = (t: Theme): Theme => ({ ...t, text: '#000000', headline: '#000000', subtitle: '#000000', line: '#000000', labelBg: '#000000', labelText: '#ffffff' });

function column(col: Any | undefined, width: number, t: Theme, o: RenderOptions, besideHeadline = false): string {
  const items: Any[] = col?.items ?? [];
  const beside = (i: number) => items[i]?._type === 'nlImage' && items[i].width === 'small' && items[i - 1]?._type === 'nlButton';
  const inner =
    (besideHeadline && items[0]?._type === 'nlText' ? HEADLINE_LEAD : '') +
    items.map((it, i) => (beside(i) ? '' : beside(i + 1) ? buttonAndImage(it, items[i + 1], t, o) : item(it, width - PAD * 2, t, o))).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${inner || '<tr><td>&nbsp;</td></tr>'}</table>`;
}

/** Text beside a headline starts level with it: the headline has 20 px above. */
const HEADLINE_LEAD = '<tr><td style="height:22px;font-size:0;line-height:22px;">&nbsp;</td></tr>';
const opensWithHeadline = (col: Any | undefined) => col?.items?.[0]?._type === 'nlHeadline';

/**
 * A Text set to two columns in a full-width row (the monthly newsletter,
 * through Roy, 2026-12-28: "only the text in two columns, after a title
 * that takes the whole width"). The row is drawn as up to three rows of the
 * same look: what stands before the text, the text's paragraphs shared
 * between two columns, what follows. So the halves stack on a phone and are
 * drawn as pictures exactly as any two columns are. Left alone: a row that
 * already has two columns, a framed row (the frame would be cut in three),
 * a text of one paragraph (nothing to share).
 */
function textInTwoColumns(s: Any): Any[] | null {
  const [first, second] = (s.columns ?? []) as Any[];
  if (s.frame === 'line' || s.frame === 'dotted' || second?.items?.length) return null;
  const items: Any[] = first?.items ?? [];
  const at = items.findIndex((it) => it?._type === 'nlText' && it.columns === 'two' && (it.body ?? []).length > 1);
  if (at < 0) return null;
  const text = items[at];
  const body: Any[] = text.body;
  // A list stays whole: only a paragraph outside a list, or a list's first line, can open the second column.
  const length = (b: Any) => (b?.children ?? []).reduce((n: number, c: Any) => n + String(c?.text ?? '').length, 0) + 40;
  const total = body.reduce((n, b) => n + length(b), 0);
  let cut = 0;
  let best = Infinity;
  for (let i = 1, left = 0; i < body.length; i++) {
    left += length(body[i - 1]);
    if (body[i]?.listItem && body[i - 1]?.listItem) continue;
    const off = Math.abs(total - 2 * left);
    if (off <= best) [best, cut] = [off, i];
  }
  if (!cut) return null;
  const half = (blocks: Any[]) => ({ ...text, columns: undefined, body: blocks });
  const one = (list: Any[]) => ({ ...s, columns: [{ ...first, items: list }] });
  const rows: Any[] = [];
  if (at > 0) rows.push(one(items.slice(0, at)));
  rows.push({ ...s, align: 'top', columns: [{ ...first, items: [half(body.slice(0, cut))] }, { ...first, items: [half(body.slice(cut))] }] });
  if (at < items.length - 1) rows.push(one(items.slice(at + 1)));
  return rows.map((r, i) => ({ ...r, _cut: rows.length === 1 ? undefined : i === 0 ? 'first' : i === rows.length - 1 ? 'last' : 'middle' }));
}

/**
 * One or two columns (the row's `columns` list, at most two). Two stack into
 * one on a phone, the first one first. A second column with nothing in it
 * leaves the first at the whole width.
 */
function row(s: Any, base: Theme, o: RenderOptions): string {
  const parts = textInTwoColumns(s);
  if (parts) return parts.map((p) => row(p, base, o)).join('');
  const bg = BG(base, s.background);
  const coloured = bg && (s.background === 'highlight' || s.background === 'accent' || (s.background === 'header' && base.header));
  const t: Theme = { ...(coloured ? onColour(base) : base), centre: s.textAlign === 'center', align: s.textAlign === 'center' || s.textAlign === 'right' ? s.textAlign : 'left', ground: bg || base.sheet };
  // Style tab: a frame sets the row in from the edges, the columns shrink to fit.
  const border = s.frame === 'line' ? 1 : s.frame === 'dotted' ? 2 : 0;
  const inset = border ? PAD : 0;
  const width = SHEET - 2 * inset - 2 * border;
  // On a phone the frame keeps its 12 px, .col-pad becomes 20 px, columns stack.
  const phoneText = (border ? PHONE_SHEET - 2 * inset - 2 * border : PHONE_SHEET) - 40;
  const deskText = (s.columns?.[1]?.items?.length ? Math.floor(width / 2) : width) - 2 * PAD;
  o = { ...o, phoneDelta: phoneText - deskText };
  const half = Math.floor(width / 2);
  const space = s.spacing === 'airy' ? 18 : 0;
  // A row cut up by textInTwoColumns keeps its space at the outer edges only.
  const spaceAbove = s._cut === 'middle' || s._cut === 'last' ? 0 : space;
  const spaceBelow = s._cut === 'middle' || s._cut === 'first' ? 0 : space;
  const inner = `padding:${border ? `${space}px 0` : '0'};font-size:0;${bg ? `background-color:${bg};` : ''}`;
  const [first, second] = (s.columns ?? []) as Any[];
  let cols: string;
  let align = 'left';
  if (!second?.items?.length) {
    cols = column(first, width, t, o);
  } else {
    align = 'center';
    const valign = s.align === 'middle' ? 'middle' : 'top';
    const col = (c: Any, other: Any) =>
      `<div class="col" style="display:inline-block;width:100%;max-width:${half}px;vertical-align:${valign};text-align:left;">${column(c, half, t, o, opensWithHeadline(other))}</div>`;
    cols = `
<!--[if mso]><table role="presentation" width="${width}" cellpadding="0" cellspacing="0" border="0"><tr><td width="${half}" valign="${valign}"><![endif]-->
${col(first, second)}
<!--[if mso]></td><td width="${half}" valign="${valign}"><![endif]-->
${col(second, first)}
<!--[if mso]></td></tr></table><![endif]-->
`;
  }
  if (!border) {
    return `<tr><td style="padding:${spaceAbove === spaceBelow ? `${space}px 0` : `${spaceAbove}px 0 ${spaceBelow}px`};font-size:0;${bg ? `background-color:${bg};` : ''}" align="${align}">${cols}</td></tr>`;
  }
  const line = `${border}px ${s.frame === 'dotted' ? 'dotted' : 'solid'} ${coloured ? '#000000' : base.line}`;
  return `<tr><td style="padding:10px ${inset}px;font-size:0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:${line};"><tr><td style="${inner}" align="${align}">${cols}</td></tr></table></td></tr>`;
}

function section(s: Any, t: Theme, o: RenderOptions, site: string): string {
  switch (s?._type) {
    case 'nlRow':
      return row(s, t, o);
    case 'nlRule': {
      if (s.style === 'space') return '<tr><td style="height:28px;font-size:0;line-height:28px;">&nbsp;</td></tr>';
      const line =
        s.style === 'thick' ? `4px solid ${t.rule}` : s.style === 'dotted' ? `3px dotted ${t.line}` : s.style === 'accent' ? `2px solid ${t.accent}` : `1px solid ${t.rule}`;
      const pad = s.style === 'dotted' || s.style === 'accent' ? `8px ${PAD}px` : '0';
      return `<tr><td style="padding:${pad};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:${line};font-size:0;line-height:0;height:1px;">&nbsp;</td></tr></table></td></tr>`;
    }
    case 'nlBanner': {
      const href = safeUrl(s.url);
      const text = lines(s.text);
      // Style tab: the campaigns' glowing yellow, or flat yellow, ochre, a dotted outline, reversed.
      const [bg, ink, glow] =
        s.style === 'flat' ? [t.highlight, t.highlightText, false]
        : s.style === 'accent' ? [t.accent, '#000000', false]
        : s.style === 'inverse' ? [t.text, t.sheet, false]
        : s.style === 'outline' ? ['', t.text, false]
        : [t.highlight, t.highlightText, true];
      const live = href ? `<a href="${esc(href)}" style="color:${ink};text-decoration:none;">${text}</a>` : text;
      // The glow is a gradient: the picture lets it show through.
      const words = branded(
        live,
        ts(s.text, 21, 600, ink, glow || s.style === 'outline' ? 'transparent' : bg, 25, s.style === 'outline' ? SHEET - PAD * 2 - 44 : SHEET - 40, { italic: true, align: 'center' }),
        o,
        href,
      );
      const type = `font-family:${FONT};font-size:21px;font-weight:600;font-style:italic;color:${ink};`;
      if (s.style === 'outline') {
        return `<tr><td style="padding:10px ${PAD}px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:2px dotted ${t.line};"><tr><td align="center" style="padding:11px 20px;${type}">${words}</td></tr></table></td></tr>`;
      }
      return `<tr><td align="center" style="padding:13px 20px;background-color:${bg};${glow ? `background-image:linear-gradient(180deg,${bg} 0%,#ffffff 50%,${bg} 100%);` : ''}${type}">${words}</td></tr>`;
    }
    case 'nlHeader': {
      // Style tab: the template's band, yellow, ochre, or no colour; fading or flat.
      const photo = bandPicture(s.image, o);
      const typed = s.editionCase === 'asis';
      // A finished picture, its words drawn in: the whole of it, at the width of the sheet or the phone.
      if (photo && !s.marks && !String(s.title ?? '').trim() && !String(s.edition ?? '').trim()) return `<tr><td style="padding:0;">${img(s.image, SHEET, t, o)}</td></tr>`;
      const band = s.style === 'highlight' ? t.highlight : s.style === 'accent' ? t.accent : s.style === 'plain' ? '' : t.header;
      const ink = photo ? '#000000' : !band ? t.headline : s.style ? '#000000' : t.headerText;
      const align: Align = s.align === 'center' || s.align === 'right' ? s.align : 'left';
      const size = num(s.titleSize, 16, 100) ?? t.titleSize;
      const weight = weightOf(s.titleWeight, t.titleItalic ? 600 : 900);
      const edSize = num(s.editionSize, 10, 60) ?? 31;
      const fade = !!band && s.fade !== 'flat';
      // The band keeps its 12 px a side on a phone.
      const band12 = { ...o, phoneDelta: PHONE_SHEET - SHEET };
      // On a phone the title comes down to 32 (Basel's to 50) and the second line to 22; smaller ones keep their size.
      const phoneTitle = t.titleItalic ? 50 : 32;
      const titleShrinks = size > phoneTitle;
      const edShrinks = edSize > 22;
      // The band fades into the sheet: a see-through picture keeps the fade.
      const behind = photo ? 'transparent' : band ? (fade ? 'transparent' : band) : t.sheet;
      // A drawn line is cut at its line height; on a picture, and in lowercase, the tails of y and g need more.
      const titleLh = photo ? 1.24 : 1.02;
      const edLh = photo || typed ? 1.24 : 1.1;
      const title = branded(
        lines(s.title),
        ts(s.title, size, weight, ink, behind, size * titleLh, SHEET - PAD * 2, { italic: t.titleItalic, spacing: t.titleItalic ? -1.5 : -0.6, align }),
        band12,
        null,
        false,
        titleShrinks ? { size: phoneTitle, lineHeight: Math.round(phoneTitle * titleLh) } : undefined,
      );
      const edition = s.edition
        ? branded(lines(s.edition), ts(typed ? String(s.edition) : String(s.edition).toUpperCase(), edSize, 400, ink, behind, Math.round(edSize * edLh), SHEET - PAD * 2, { align }), band12, null, false, edShrinks ? { size: 22, lineHeight: Math.round(22 * edLh) } : undefined)
        : '';
      const titleDiv = `<div${titleShrinks ? ' class="title"' : ''} style="font-size:${size}px;font-weight:${weight};${t.titleItalic ? 'font-style:italic;' : ''}line-height:102%;letter-spacing:${t.titleItalic ? -1.5 : -0.6}px;">${title}</div>`;
      const editionDiv = s.edition ? `<div${edShrinks ? ' class="edition"' : ''} style="padding-top:2px;font-size:${edSize}px;font-weight:400;${typed ? '' : 'text-transform:uppercase;'}line-height:110%;">${edition}</div>` : '';
      if (photo) return pictureBand(photo, `${s.title ? titleDiv : ''}${editionDiv}`, align, ink, band || t.highlight, !!s.marks, site);
      return `<tr><td${align !== 'left' ? ` align="${align}"` : ''} style="background-color:${band || t.sheet};${fade ? `background-image:linear-gradient(180deg,${band} 0%,${band} 55%,${t.sheet} 100%);` : ''}${align !== 'left' ? `text-align:${align};` : ''}padding:22px ${PAD}px 28px;font-family:${FONT};color:${ink};">
        ${titleDiv}
        ${editionDiv}
      </td></tr>`;
    }
    case 'nlHero':
      return hero(s, t, o, site);
    case 'nlPartners': {
      const logos: Any[] = (s.logos ?? []).filter((l: Any) => l?.image?.asset || o.placeholders);
      if (!logos.length) return '';
      // One picture alone is the whole strip, as in the monthly; otherwise
      // the Style tab's logos per line (two when empty).
      const per = [3, 4].includes(Number(s.perLine)) ? Number(s.perLine) : 2;
      const each = logos.length === 1 ? SHEET : Math.floor(SHEET / per);
      // Style tab: a largest width, each logo centred in its place at it.
      const cap = num(s.logoWidth, 30, 660);
      const w = cap ? Math.min(each, cap) : each;
      const cells = logos.map(
        (l) =>
          `<div class="col" style="display:inline-block;width:100%;max-width:${each}px;vertical-align:top;">${
            w < each
              ? `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:6px 0;">${img(l.image, w, t, o, l.url, undefined, false)}</td></tr></table>`
              : img(l.image, each, t, o, l.url)
          }</div>`,
      );
      return `<tr><td style="padding:6px 0 10px;font-size:0;${s.background === 'white' ? 'background-color:#ffffff;' : ''}" align="center">${cells.join('\n')}</td></tr>`;
    }
    default:
      return '';
  }
}

/**
 * The top photo, in Lilanga's two layouts: the title over the photo (a
 * background image, so the title stays live text; VML repeats it for
 * Outlook on Windows) or the title under it.
 */
function hero(s: Any, t: Theme, o: RenderOptions, site: string): string {
  const src = imageUrl(s.image, SHEET, o, SHEET / 283);
  const logo = `<a href="${esc(site)}/"><img src="${esc(site)}/assets/newsletter/wordmark-white.png" width="78" alt="ceramic brussels" style="width:78px;font-family:Helvetica,Arial,sans-serif;font-size:16px;color:#ffffff;"></a>`;
  const size = s.titleSize === 'small' ? 30 : s.titleSize === 'large' ? 52 : 40;
  if (s.layout === 'under' || s.layout === 'band' || !src) {
    const band = s.layout === 'band';
    const title = branded(lines(s.title), ts(s.title, size, 900, band ? t.highlightText : t.headline, band ? t.highlight : t.sheet, size * 1.1, SHEET - PAD * 2), { ...o, phoneDelta: PHONE - (SHEET - PAD * 2) }, null, false, { size: 32, lineHeight: 35 });
    return `<tr><td style="padding:0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${src || o.placeholders ? `<tr><td>${img(s.image, SHEET, t, o, s.url, SHEET / 283)}</td></tr>` : ''}
      ${title ? `<tr><td class="col-pad hero-title" style="padding:${band ? `14px ${PAD}px 14px` : `18px ${PAD}px 6px`};${band ? `background-color:${t.highlight};` : ''}color:${band ? t.highlightText : t.headline};font-family:${FONT};font-size:${size}px;font-weight:900;line-height:110%;">${title}</td></tr>` : ''}
    </table></td></tr>`;
  }
  // Over the photo: see-through, with the title's shadow drawn in.
  const title = branded(lines(s.title), ts(s.title, size, 900, '#ffffff', 'transparent', size * 1.1, SHEET - 28, { shadow: true }), { ...o, phoneDelta: PHONE_SHEET - SHEET }, null, false, { size: 32, lineHeight: 35 });
  return `<tr><td class="hero" valign="top" bgcolor="${t.sheet}" background="${esc(src)}" style="background-image:url('${esc(src)}');background-position:center top;background-size:cover;background-repeat:no-repeat;">
<!--[if gte mso 9]><v:rect xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false" style="width:495pt;height:209pt;"><v:fill type="frame" src="${esc(src)}" color="${t.sheet}" /><v:textbox inset="0,0,0,0"><![endif]-->
<div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr><td class="hero-top" valign="top" height="206" style="height:206px;padding:16px 14px 0;">${logo}</td></tr>
  <tr><td class="hero-title" valign="bottom" style="padding:0 14px 16px;color:#ffffff;font-family:${FONT};font-size:${size}px;font-weight:900;line-height:110%;text-shadow:0 1px 12px rgba(0,0,0,0.35);">${title}</td></tr>
</table></div>
<!--[if gte mso 9]></v:textbox></v:rect><![endif]-->
</td></tr>`;
}

/** A title band's background picture, whole (as cropped in the Studio), and the height it gives the band. */
function bandPicture(image: Any | undefined, o: RenderOptions): { src: string; height: number } | null {
  const m = String(image?.asset?._ref ?? image?.asset?._id ?? '').match(/-(\d+)x(\d+)-\w+$/);
  if (!m) return null;
  const c = image?.crop ?? {};
  const w = Number(m[1]) * (1 - (c.left ?? 0) - (c.right ?? 0));
  const h = Number(m[2]) * (1 - (c.top ?? 0) - (c.bottom ?? 0));
  const height = Math.round(Math.min(420, Math.max(140, (SHEET * h) / w)));
  const src = imageUrl(image, SHEET, o, SHEET / height);
  return src ? { src, height } : null;
}

/**
 * The title band on a picture: the title at the top, and the fair's logo and
 * dates at the bottom if asked. The words stay text over a background image,
 * which VML repeats for Outlook on Windows, as in the top photo.
 */
function pictureBand(photo: { src: string; height: number }, words: string, align: Align, ink: string, behind: string, marks: boolean, site: string): string {
  const top = photo.height - (marks ? 58 : 0);
  const mark = (file: string, width: number, alt: string) =>
    `<img src="${esc(site)}/assets/newsletter/${file}" width="${width}" alt="${alt}" style="width:${width}px;font-family:Helvetica,Arial,sans-serif;font-size:14px;color:#000000;">`;
  return `<tr><td valign="top" bgcolor="${behind}" background="${esc(photo.src)}" style="background-color:${behind};background-image:url('${esc(photo.src)}');background-position:center top;background-size:cover;background-repeat:no-repeat;">
<!--[if gte mso 9]><v:rect xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false" style="width:495pt;height:${Math.round(photo.height * 0.75)}pt;"><v:fill type="frame" src="${esc(photo.src)}" color="${behind}" /><v:textbox inset="0,0,0,0"><![endif]-->
<div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr><td class="${marks ? 'band-top' : 'band-tall'}" align="${align}" valign="top" height="${top}" style="box-sizing:border-box;height:${top}px;text-align:${align};padding:14px ${PAD}px 10px;font-family:${FONT};color:${ink};">${words}</td></tr>
  ${marks ? `<tr><td style="padding:0 ${PAD + 4}px 12px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="left" valign="bottom">${mark('wordmark-black.png', 82, 'ceramic brussels')}</td><td align="right" valign="bottom">${mark('dates-2027-black.png', 164, '20 to 24 January 2027')}</td></tr></table></td></tr>` : ''}
</table></div>
<!--[if gte mso 9]></v:textbox></v:rect><![endif]-->
</td></tr>`;
}

/* -------------------------------------------------------------- frame */

const LANG_LABEL: Record<string, string> = { en: 'Read in English', fr: 'Lire en français', nl: 'In het Nederlands lezen' };

function languages(doc: Any, t: Theme, o: RenderOptions): string {
  const links = (['en', 'fr', 'nl'] as const)
    .filter((l) => l !== (doc.language ?? 'en'))
    .map((l) => [l, safeUrl(doc.translations?.[l])] as const)
    .filter(([, href]) => href);
  if (!links.length) return '';
  const pill = ([l, href]: readonly [string, string | null]) =>
    `<div class="col" style="display:inline-block;width:100%;max-width:318px;vertical-align:top;"><table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:4px auto;border-collapse:separate;"><tr><td style="border:1px solid ${t.line};border-radius:7px;padding:5px 14px;">${branded(`<a href="${esc(href!)}" style="font-family:${FONT};font-size:12px;color:${t.text};text-decoration:none;">${LANG_LABEL[l]}</a>`, ts(LANG_LABEL[l], 12, 400, t.text, t.sheet, 15, 280, { align: 'center' }), { ...o, phoneDelta: 0 }, href)}</td></tr></table></div>`;
  return `<tr><td style="padding:14px 12px 12px;font-size:0;" align="center">${links.map(pill).join('\n')}</td></tr>`;
}

/**
 * The footer: logo, dates and Instagram of the fair the newsletter is for.
 * The logo and dates are cut from the fair's footer artwork in Sanity,
 * as in Lilanga's templates; change them here each edition.
 */
const FOOTERS = {
  brussels: {
    url: '/en/',
    logo: 'https://cdn.sanity.io/images/5hqzhin7/production/5e4ae2db68db3c5dd6e0e29c52dc81ebf7770f10-2567x486.jpg?rect=40,200,400,250&w=200&fm=jpg&q=85',
    dates: 'https://cdn.sanity.io/images/5hqzhin7/production/5e4ae2db68db3c5dd6e0e29c52dc81ebf7770f10-2567x486.jpg?rect=900,215,700,240&w=280&fm=jpg&q=85',
    // The same artwork on white, for the light themes: the one above is cut on black.
    lightLogo: 'https://dim.mcusercontent.com/cs/73ff2542d8372d84abeedd5a2/images/beae7d63-d454-67c7-e0f8-fd089d38f52f.jpg?rect=60,160,332,178&w=85&h=46&dpr=2',
    lightDates: 'https://dim.mcusercontent.com/cs/73ff2542d8372d84abeedd5a2/images/beae7d63-d454-67c7-e0f8-fd089d38f52f.jpg?rect=935,160,630,178&w=162&h=46&dpr=2',
    datesAlt: '20 to 24 January 2027',
    instagram: 'ceramic.brussels',
  },
  basel: {
    url: 'https://www.ceramic-basel.com/',
    logo: 'https://dim.mcusercontent.com/cs/73ff2542d8372d84abeedd5a2/images/47c82b93-5f12-4f9c-1895-753a4330e4a9.jpg?rect=60,145,332,146&w=85&h=37&dpr=2',
    dates: 'https://dim.mcusercontent.com/cs/73ff2542d8372d84abeedd5a2/images/47c82b93-5f12-4f9c-1895-753a4330e4a9.jpg?rect=935,148,630,178&w=162&h=46&dpr=2',
    lightLogo: 'https://dim.mcusercontent.com/cs/73ff2542d8372d84abeedd5a2/images/47c82b93-5f12-4f9c-1895-753a4330e4a9.jpg?rect=60,145,332,146&w=85&h=37&dpr=2',
    lightDates: 'https://dim.mcusercontent.com/cs/73ff2542d8372d84abeedd5a2/images/47c82b93-5f12-4f9c-1895-753a4330e4a9.jpg?rect=935,148,630,178&w=162&h=46&dpr=2',
    datesAlt: '15 to 20 June 2027',
    instagram: 'ceramic.basel',
  },
} as const;

function footer(doc: Any, t: Theme, site: string, o: RenderOptions): string {
  const f = FOOTERS[(doc.footer as 'brussels' | 'basel') ?? t.footer] ?? FOOTERS.brussels;
  const home = f.url.startsWith('/') ? `${site}${f.url}` : f.url;
  const light = t.sheet === '#ffffff';
  const logo = `<a href="${esc(home)}"><img src="${esc(light ? f.lightLogo : f.logo)}" width="100" alt="ceramic ${f === FOOTERS.basel ? 'basel' : 'brussels'}" style="width:100px;font-family:Helvetica,Arial,sans-serif;font-size:16px;color:${t.text};"></a>`;
  const dates = `<img src="${esc(light ? f.lightDates : f.dates)}" width="140" alt="${esc(f.datesAlt)}" style="width:140px;margin:0 auto;font-family:Helvetica,Arial,sans-serif;font-size:16px;color:${t.text};">`;
  return `<tr><td style="padding:14px 12px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr><td style="border-top:1px solid ${t.line};font-size:0;line-height:0;">&nbsp;</td></tr>
  <tr><td style="padding:14px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td class="footer-cell" width="33%" valign="middle" style="width:33%;">${logo}</td>
    <td class="footer-cell" width="34%" align="center" valign="middle" style="width:34%;">${dates}</td>
    <td class="footer-cell" width="33%" align="right" valign="middle" style="width:33%;font-family:${FONT};font-size:16px;">${branded(`<a href="https://www.instagram.com/${f.instagram}/" style="color:${t.text};text-decoration:none;">@${f.instagram}</a>`, ts(`@${f.instagram}`, 16, 400, t.text, t.sheet, 19, 200, { align: 'right' }), { ...o, phoneDelta: 0 }, `https://www.instagram.com/${f.instagram}/`)}</td>
  </tr></table></td></tr>
</table></td></tr>`;
}

function head(doc: Any, t: Theme, site: string, pictures = false): string {
  // Only for a title band on a picture: on a phone it is as tall as the picture is there.
  const bandTop = (doc.sections ?? []).some((s: Any) => s?._type === 'nlHeader' && !s.hidden && s.image?.asset) ? '    .band-top { height: 94px !important; }\n    .band-tall { height: 150px !important; }\n' : '';
  const font = (w: number) =>
    `@font-face { font-family: 'Noi Grotesk'; font-weight: ${w}; font-style: normal; src: url('${site}/fonts/noi-grotesk-${w}.woff2') format('woff2'); }`;
  return `<!doctype html>
<html lang="${esc(doc.language ?? 'en')}" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${esc(doc.subject ?? '')}</title>
<!--[if mso]>
<noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
<style>
  * { font-family: Arial, Helvetica, sans-serif !important; }
  .col { width: ${COL}px !important; }
  .dropcap { font-size: inherit !important; line-height: inherit !important; padding: 0 !important; float: none !important; }
</style>
<![endif]-->
<style>
  @media screen { ${[400, 500, 600, 900].map(font).join(' ')} }
  body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
  table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; border-collapse: collapse; }
  img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; display: block; height: auto; }
  p { margin: 0 0 12px; }
  p:last-child { margin-bottom: 0; }
  a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; }
  .big { font-size: 18px !important; line-height: 140% !important; }
  .small { font-size: 12px !important; }
  .dropcap { float: left; font-size: 44px; line-height: 38px; padding: 2px 3px 0 0; font-weight: 400; }
  @media only screen and (max-width: 680px) {
${pictures ? PHONE_PICTURES : ''}${bandTop}    .sheet { width: 100% !important; }
    .col { max-width: 100% !important; width: 100% !important; }
    .col-pad { padding-left: 20px !important; padding-right: 20px !important; }
    .hero-top { height: 150px !important; }
    .hero-title { font-size: 32px !important; }
    .title { font-size: ${t.titleItalic ? 50 : 32}px !important; }
    .edition { font-size: 22px !important; }
    .headline { font-size: 22px !important; }
    .img-fluid { width: 100% !important; max-width: 100% !important; }
    .footer-cell { display: block !important; width: 100% !important; text-align: center !important; padding: 8px 0 !important; }
    .footer-cell img { margin: 0 auto !important; }
  }
</style>
</head>`;
}

/** The whole email. `doc` is a newsletter document, draft or published. */
export function renderNewsletter(doc: Any, o: RenderOptions): string {
  const t = themeOf(doc.theme);
  o = { ...o, asPictures: doc.headingsAs === 'images' };
  const site = (o.siteUrl ?? 'https://www.ceramic.brussels').replace(/\/$/, '');
  const body = (doc.sections ?? [])
    .filter((s: Any) => !s?.hidden)
    .map((s: Any) => section(s, t, o, site))
    .join('\n');
  return `${head(doc, t, site, o.asPictures)}
<body style="margin:0;padding:0;background-color:${t.page};">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;">${esc(doc.previewText ?? '')}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${t.page};">
<tr><td align="center" style="padding:0;">
<!--[if mso]><table role="presentation" width="${SHEET}" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" class="sheet" width="${SHEET}" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:${SHEET}px;background-color:${t.sheet};">
${languages(doc, t, o)}
${body}
${footer(doc, t, site, o)}
</table>
<!--[if mso]></td></tr></table><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:${SHEET}px;">
  <tr><td align="center" style="padding:22px 20px 30px;line-height:160%;color:${t.legal};font-family:Helvetica,Arial,sans-serif;font-size:11px;">
    This email was sent to <a href="mailto:*|EMAIL|*" style="color:${t.legal};">*|EMAIL|*</a><br>
    <a href="*|ABOUT_LIST|*" style="color:${t.legal};">why did I get this?</a> &nbsp; <a href="*|UNSUB|*" style="color:${t.legal};">unsubscribe from this list</a> &nbsp; <a href="*|UPDATE_PROFILE|*" style="color:${t.legal};">update subscription preferences</a><br>
    *|LIST:ADDRESSLINE|*
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
