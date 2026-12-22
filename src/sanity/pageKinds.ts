import { HUBS } from '../lib/hubs';

/**
 * Which fields of a `page` document the site reads, by the kind of page it is.
 *
 * One `page` type serves three roles - a hub tab, the main page behind a
 * listing (exhibitors, artists, news), a standalone page - and each
 * route reads a different part of it: the exhibitors page never shows Body, a
 * laureates tab shows only its lead paragraph, a guest-of-honour tab only its
 * label and slug. The page form hides every field the page being edited does not read
 * (page.ts), so an editor never fills in something that changes nothing, and
 * the placement fields that tie a main page to its URL are out of reach.
 *
 * Mirrors the routes under src/pages/[lang]/ - change both together.
 */
export type PageField =
  | 'title'
  | 'tabLabel'
  | 'navLabel'
  | 'slug'
  | 'section'
  | 'order'
  | 'intro'
  | 'intro2'
  | 'dates'
  | 'mapUrl'
  | 'cover'
  | 'heroImages'
  | 'sections'
  | 'aside'
  | 'body'
  | 'links'
  | 'settingsPointer'
  | 'images'
  | 'seo';

/** A standalone page (no hub) is drawn from all of it. */
const STANDALONE: PageField[] = ['title', 'slug', 'order', 'navLabel', 'intro', 'cover', 'heroImages', 'sections', 'body', 'images', 'seo'];

/** Every hub tab: its name, the pill label, the hub it belongs to (read-only), SEO. */
const TAB: PageField[] = ['title', 'tabLabel', 'section', 'seo'];

const FULL: PageField[] = ['intro', 'cover', 'heroImages', 'sections', 'body', 'images'];
const TEXT: PageField[] = ['intro', 'sections', 'body', 'images'];

/** What each hub tab adds to TAB. `*` covers every tab of the hub. */
const HUB_TABS: Record<string, Record<string, PageField[]>> = {
  about: { 'the-fair': FULL, '*': TEXT },
  // Press & media (request #19): every tab is a list the code draws under a
  // lead. Stories and press have two headings, each with a lead of its own
  // (interviews / collectors' voices, as seen in the press / press room),
  // so those two pages carry a second lead paragraph.
  'press-media': { stories: ['intro', 'intro2'], press: ['intro', 'intro2'], '*': ['intro'] },
  'art-prize': { about: FULL, laureates: ['intro'], awards: ['intro'], jury: ['intro'] },
  // Talks lists events; only La Cambre draws the closing images.
  // Ceramic and the city: the lead and the trail's dates beside its logo,
  // the venues (cityVenue documents), then the "about" stack.
  programme: { 'la-cambre': FULL, 'ceramic-and-the-city': ['intro', 'dates', 'mapUrl', 'sections'], '*': TEXT },
  // The about tab is the public page; programme lists VIP events under its
  // text; lounge and hotel deal draw their cover as the picture at the top
  // (Vip.astro reads page.cover there, so the field must show); the access
  // page is the locked state (its forms are code).
  vip: {
    about: FULL,
    programme: TEXT,
    lounge: ['intro', 'cover', 'sections', 'body', 'images'],
    // `links` is the pill the hotel column ends in (Vip.astro), a field
    // rather than a block so it sits under the text it belongs to.
    'hotel-deal': ['intro', 'cover', 'sections', 'body', 'links', 'settingsPointer', 'images'],
    access: ['intro', 'sections'],
    '*': TEXT,
  },
  partners: { '*': TEXT },
  visit: {
    'practical-info': ['intro', 'images'],
    'food-drinks': ['intro', 'body'],
    '*': ['intro', 'sections', 'body'],
  },
};

/** The listing routes' main pages: the lead and blocks around a generated list. */
const LISTING: Record<string, PageField[]> = {
  exhibitors: ['title', 'section', 'intro', 'sections', 'seo'],
  artists: ['title', 'section', 'intro', 'sections', 'seo'],
  news: ['title', 'section', 'intro', 'sections', 'seo'],
  // No contact: /contact merged into about → "contact & team" on 2026-09-24.
};

export function pageFields(section?: string | null, slug?: string | null): Set<PageField> {
  if (!section) return new Set(STANDALONE);
  if (LISTING[section]) {
    const fields = new Set(LISTING[section]);
    // The exhibitors platform page renders two stacks side by side - its
    // Sidebar is the frame's narrow right column (docs/exhibitors-platform.md).
    if (section === 'exhibitors' && slug === 'platform') fields.add('aside');
    return fields;
  }
  const hub = HUBS[section];
  if (!hub) return new Set(STANDALONE);
  const tabSlug = slug || hub.tabs[0]?.slug;
  const tab = hub.tabs.find((t) => t.slug === tabSlug);
  // The guest of honour is an artist document; its tab pages only name the
  // pills - matched on the English slug, so that stays visible.
  if (section === 'guest-of-honour') return new Set(['title', 'tabLabel', 'slug', 'section']);
  // A tab that links to another hub (programme → awards, about → partners)
  // has no page of its own, so nothing on the document is ever shown.
  if (tab?.link) return new Set(['title', 'section']);
  const extra = HUB_TABS[section]?.[tabSlug ?? ''] ?? HUB_TABS[section]?.['*'] ?? [];
  return new Set([...TAB, ...extra]);
}

/** For the `hidden` callbacks in page.ts. */
export const pageHides =
  (field: PageField) =>
  ({ document }: { document?: Record<string, any> }) =>
    !pageFields(document?.section, document?.slug?.en?.current).has(field);
