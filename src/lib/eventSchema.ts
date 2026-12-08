import { urlFor } from '../sanity/image';
import { localePath } from './i18n';
import { hubTabPath } from './hubs';
import type { LocaleId } from './locales';

/**
 * The fair as schema.org Event data, for the homepage and the practical-info
 * tab of visitors info (SEO audit of 2026-12-08). Everything comes from the
 * content that page already prints, so the structured data cannot drift from
 * it and every language carries the same events:
 *
 * - dates and times: the current edition's opening hours. Slots ticked
 *   "invitation only" (preview, vernissage) become their own event with no
 *   offers; the rest make up the public fair.
 * - address: Site settings → Practical info (venue name, address lines).
 * - offers: the edition's tickets, with "22 €" / "1,25 €" / "Free" read as
 *   numbers; a ticket whose price is not a number is left out.
 * - images: one Sanity picture cropped to 16:9, 4:3 and 1:1, as Google asks.
 *
 * The type is plain Event: Google's Rich Results Test does not pick up the
 * ExhibitionEvent subtype at all ("No items detected", 2026-12-08), so the
 * subtype rides along as additionalType.
 *
 * Nothing here throws: a time or price it cannot read is skipped, and with no
 * readable slots the event falls back to the edition's start and end dates.
 * One bad value must never cost the build (see "Gotchas" in CLAUDE.md).
 */

const TZ = 'Europe/Brussels';
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** "+01:00" in January, "+02:00" in summer: Brussels' offset on that day. */
function offset(date: string): string {
  try {
    const name = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, timeZoneName: 'longOffset' })
      .formatToParts(new Date(`${date}T12:00:00Z`))
      .find((p) => p.type === 'timeZoneName')?.value;
    const m = name?.match(/[+-]\d{2}:\d{2}/);
    return m ? m[0] : '+00:00';
  } catch {
    return '+01:00';
  }
}

/** "13—16:00", "11–19h", "10:30 - 18:00" → start and end as HH:MM. */
function slotTimes(time: unknown): { start: string; end: string } | null {
  const m = String(time ?? '').match(/(\d{1,2})(?:[:.h](\d{2}))?\s*[—–-]\s*(\d{1,2})(?:[:.h](\d{2}))?/);
  if (!m) return null;
  const hm = (h: string, min?: string) => (Number(h) > 24 ? null : `${h.padStart(2, '0')}:${min ?? '00'}`);
  const start = hm(m[1], m[2]);
  const end = hm(m[3], m[4]);
  return start && end ? { start, end } : null;
}

const at = (date: string, hm: string) => `${date}T${hm}:00${offset(date)}`;

/** "22 €" → 22, "1,25 €" → 1.25, "Free" / "Gratuit" / "Gratis" → 0, anything else → null. */
function priceOf(price: unknown): number | null {
  const s = String(price ?? '').trim();
  if (/^(free|gratuit|gratis|0)\b/i.test(s)) return 0;
  const m = s.match(/(\d+(?:[.,]\d{1,2})?)/);
  return m ? Number(m[1].replace(',', '.')) : null;
}

/** "Rue Picard 3\n1000 Brussels" → a PostalAddress; the last line read as postcode + town when it is one. */
function postalAddress(address: unknown) {
  const lines = String(address ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const last = lines.at(-1)?.match(/^(\d{4})\s+(.+)$/);
  return {
    '@type': 'PostalAddress',
    ...(last
      ? { streetAddress: lines.slice(0, -1).join(', ') || undefined, postalCode: last[1], addressLocality: last[2] }
      : { streetAddress: lines.join(', ') || undefined, addressLocality: 'Brussels' }),
    addressCountry: 'BE',
  };
}

function images(image: any): string[] | undefined {
  if (!image?.asset) return undefined;
  const crop = (w: number, h: number) => urlFor(image).width(w).height(h).fit('crop').auto('format').quality(80).url();
  return [crop(1920, 1080), crop(1600, 1200), crop(1200, 1200)];
}

interface Slot {
  date: string;
  start: string;
  end: string;
  label?: string;
}

export interface EventSchemaInput {
  lang: LocaleId;
  site: URL;
  edition: any;
  settings: any;
  /** The picture for the event: the homepage's hero, on both pages. */
  image: any;
  description?: string;
  /** Text after the fair's name on the invitation-only event: "upon invitation". */
  invitationLabel: string;
}

/** A JSON-LD object (an @graph of the public fair and its invitation-only days), or null without a current edition. */
export function eventSchema({ lang, site, edition, settings, image, description, invitationLabel }: EventSchemaInput) {
  if (!edition) return null;
  const abs = (path: string) => new URL(localePath(lang, path), site).href;
  const home = abs('/');
  const visit = abs(hubTabPath('visit', 'practical-info', lang));
  const name = edition.title ?? `ceramic brussels ${edition.year}`;
  const info = settings?.practicalInfo ?? {};

  const slots: (Slot & { invitationOnly: boolean })[] = [];
  for (const day of edition.openingHours ?? []) {
    if (!DAY.test(String(day?.date ?? ''))) continue;
    for (const slot of day.slots ?? []) {
      const times = slotTimes(slot?.time);
      if (times) slots.push({ date: day.date, ...times, label: slot.label, invitationOnly: !!slot.invitationOnly });
    }
  }
  const pub = slots.filter((s) => !s.invitationOnly);
  const invite = slots.filter((s) => s.invitationOnly);

  const location = {
    '@type': 'Place',
    name: info.venueName ?? edition.venue ?? 'Tour & Taxis',
    address: postalAddress(info.address),
  };
  const pictures = images(image);
  const organizer = { '@type': 'Organization', name: 'ceramic brussels', url: home };
  const common = {
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location,
    ...(pictures ? { image: pictures } : {}),
    organizer,
  };

  const offers = (edition.tickets ?? [])
    .map((tk: any) => ({ tk, price: priceOf(tk?.price) }))
    .filter(({ price }: { price: number | null }) => price !== null)
    .map(({ tk, price }: { tk: any; price: number }) => ({
      '@type': 'Offer',
      ...(tk.name ? { name: tk.name } : {}),
      price,
      priceCurrency: 'EUR',
      availability: 'https://schema.org/InStock',
      url: edition.ticketsUrl ?? visit,
    }));

  const first = pub[0];
  const last = pub.at(-1);
  const publicEvent = {
    '@type': 'Event',
    additionalType: 'https://schema.org/ExhibitionEvent',
    '@id': `${home}#fair-${edition.year}`,
    name,
    ...(description ? { description } : {}),
    url: home,
    startDate: first ? at(first.date, first.start) : edition.startDate,
    endDate: last ? at(last.date, last.end) : edition.endDate,
    ...common,
    ...(offers.length ? { offers } : {}),
  };
  if (!publicEvent.startDate || !publicEvent.endDate) return null;

  const graph: object[] = [publicEvent];
  // One event per invitation-only day: the preview and vernissage of 20 January 2027.
  for (const date of [...new Set(invite.map((s) => s.date))]) {
    const day = invite.filter((s) => s.date === date);
    const labels = [...new Set(day.map((s) => s.label).filter(Boolean))].join(' & ');
    graph.push({
      '@type': 'Event',
      additionalType: 'https://schema.org/ExhibitionEvent',
      '@id': `${home}#opening-${date}`,
      name: `${name} — ${labels ? `${labels} ` : ''}(${invitationLabel})`,
      ...(description ? { description } : {}),
      url: home,
      startDate: at(date, day[0].start),
      endDate: at(date, day.at(-1)!.end),
      isAccessibleForFree: false,
      ...common,
    });
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}
