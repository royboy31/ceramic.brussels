import type { StringKey } from './i18n';
import { DEFAULT_LOCALE, LOCALE_IDS, type LocaleId } from './locales';

/**
 * The hub pages of the site and their pill tabs, as laid out in the Figma
 * design. A hub lives at `/[lang]/<segment>`; its first tab is the hub itself
 * and every other tab is `/[lang]/<segment>/<tab segment>`.
 *
 * **`slug` and `route` are identifiers, `segment` is the URL.** The English
 * identifiers are shared by three things - the Sanity navigation `anchor`
 * field, the `slug.en` of the `page` document carrying a tab's text (see
 * `pageForTab`), and the internal keys used throughout the code - so they
 * must stay put. `segment` is the only thing a visitor sees, and it is
 * translated, which is what gives French and Dutch real URLs
 * (`/fr/a-propos/equipe`, not `/fr/about/team`) without a content migration.
 *
 * **Where a segment comes from: the live site first.** Wherever
 * www.ceramic.brussels already has a French or Dutch address for a page, that
 * is the segment, word for word - including where its French is inclusive
 * (`laureat-es`) or its wording has since been superseded
 * (`comite-strategique`, still the tab labelled "comité consultatif"). Only a
 * page the old site never had, or never translated, is translated here. The
 * slugs were read out of `legacy-export/normalized/pages.json`, which carries
 * all 47 old pages per locale.
 *
 * That rule pays off twice at a *hub root*, because the new hub root is the
 * same page as the old one: `/fr/infos-pratiques`, `/fr/invitee-d-honneur`,
 * `/nl/visitors-info`, `/nl/guest-of-honour` and `/fr|nl/art-prize` are built
 * here exactly as the old site spells them and need no redirect at all. The
 * last three keep an English word in a French or Dutch URL for that reason
 * alone - the URL survives, which is worth more than the reading.
 *
 * A *tab* is nested where the old site was flat, so `/fr/equipe` becomes
 * `/fr/a-propos/equipe` and a 301 fires whatever the word is: no URL survives
 * either way. The old wording is still copied where it exists, so the word an
 * editor knows stays the word; but where the old site left the tab in English
 * it is translated here (`prix`/`prijzen`, `laureaten`, `medias`,
 * `adviesraad`), since keeping the English bought no redirect.
 *
 * The one page not taken from the old site is the *about* hub, whose old slug
 * is `ceramic-brussels` in all three languages - the site's own name, and the
 * English has moved to `/en/about` regardless, so there was nothing to
 * preserve.
 *
 * Accents and spaces are dropped. Nothing else is invented, and a missing
 * segment falls back to the English identifier, so adding a tab cannot break
 * a build.
 *
 * Labels come from STRINGS so they are translated with the build; an editor
 * can override a label through the page's `tabLabel`.
 */
export type Segment = Partial<Record<LocaleId, string>>;

export interface HubTab {
  /** Stable English identifier: Sanity `anchor`, `page.slug.en`, internal keys. */
  slug: string;
  /** What the URL says, per locale. Falls back to `slug`. */
  segment?: Segment;
  label: StringKey;
  /**
   * A pill that leads to another hub instead of to a page of this one: the
   * programme's "awards" goes to the art prize awards, the about hub's
   * "partners" to the partners hub, as the design draws them. No route is
   * generated for a link tab and it is never the active one.
   */
  link?: { route: string; tab?: string };
  /**
   * A tab whose content is documents of its own rather than a `page`: the
   * exhibition pass, which lists `exhibition` records (#48). A `pageTabs` hub
   * normally drops a tab with no published page, which is right when the page
   * *is* the content and wrong here. Such a tab is on the site when it has
   * either - `has` in `hubRouteParams`.
   */
  ownContent?: true;
  /**
   * Behind the VIP gate (docs/vip-access.md). A locked tab is never
   * prerendered: the Worker renders it on request once src/middleware.ts has
   * found a VIP session, and sends everyone else to the hub's access page.
   * In `astro dev` there is no Worker and it renders like any other tab.
   */
  locked?: boolean;
  /**
   * Built and reachable, but no pill: a tab the design no longer shows whose
   * address must keep working (the old site's URLs redirect onto it), or the
   * VIP access page, which the gate redirects to.
   */
  hidden?: boolean;
}

export interface Hub {
  /** Stable English identifier for the hub. */
  route: string;
  /** What the URL says, per locale. Falls back to `route`. */
  segment?: Segment;
  title: StringKey;
  tabs: HubTab[];
  /**
   * Every tab past the first is a `page` document, so a tab whose page is
   * not published is neither built nor given a pill: unpublishing a page in
   * the Studio takes it off the site and keeps its draft (Félicie,
   * 2026-09-28). The first tab is the hub's own address, which the menu
   * links to, so it is always built. Hubs whose tabs come from other
   * documents (guest of honour, partners, VIP) leave this off.
   */
  pageTabs?: boolean;
  /**
   * The order the pills are drawn in, when the design's differs from `tabs`.
   * `tabs` decides the routes - its first entry is the hub root - so a pill
   * the design puts first without making it the hub's own address is moved
   * here rather than there. Tabs it does not name keep their place, after.
   */
  pillOrder?: string[];
}

export const HUBS: Record<string, Hub> = {
  'guest-of-honour': {
    route: 'guest-of-honour',
    // Both the old site's own addresses. Its Dutch was never translated, and
    // keeping it means /nl/guest-of-honour survives the move untouched.
    segment: { fr: 'invitee-d-honneur' },
    title: 'nav.guestOfHonour',
    tabs: [
      { slug: 'about', segment: { fr: 'a-propos', nl: 'over' }, label: 'tabs.about' },
      { slug: 'interview', segment: { fr: 'entretien' }, label: 'tabs.interview' },
    ],
  },
  'art-prize': {
    route: 'art-prize',
    // The old site published this page as /fr/art-prize and /nl/art-prize; it
    // never translated either, and leaving them be keeps both URLs alive.
    title: 'nav.artPrize',
    pageTabs: true,
    tabs: [
      { slug: 'about', segment: { fr: 'a-propos', nl: 'over' }, label: 'tabs.about' },
      // French as the old site writes it, inclusive hyphen and all.
      { slug: 'laureates', segment: { fr: 'laureat-es', nl: 'laureaten' }, label: 'tabs.laureates' },
      // Jury before awards, as the menu lists them (request #26, 2026-09-24).
      { slug: 'jury', label: 'tabs.jury' },
      { slug: 'awards', segment: { fr: 'prix', nl: 'prijzen' }, label: 'tabs.awards' },
    ],
  },
  programme: {
    route: 'programme',
    segment: { nl: 'programma' },
    title: 'nav.programme',
    pageTabs: true,
    // The designer's order of 2026-09-17 (backend request #8): talks first,
    // which makes /[lang]/programme the talks page, then the award ceremony,
    // then La Cambre. The old site's /programme was an alias of food & drinks
    // and already redirects onto this hub root, so the move costs no URL; the
    // 2026 talks page (`programme-69`) is re-pointed at the root in
    // scripts/legacy-redirects.mjs, and src/sanity/previewPaths.ts follows.
    // The fourth pill is the exhibition pass (backend request #48, merged with
    // #36; Léonie's frame of 2026-09-30). It was left out while there was
    // nothing behind it - a tab with no content is a pill onto an empty page -
    // and the `exhibition` document type is what changed that.
    //
    // The frame draws the pills in a different order, La Cambre first. Not
    // followed: talks is the hub root, so /[lang]/programme *is* the talks
    // page and `programme-69` redirects onto it. Reordering would move a URL
    // and need a redirect for no gain the client asked for (Lilanga raised it,
    // Kamindu agreed, 2026-10-01).
    // Ceramic and the city's pill is drawn first (Léonie's frame of
    // 2026-12-18) without being the first tab: talks stays the hub root, so
    // no address moves. See `pillOrder`.
    pillOrder: ['ceramic-and-the-city', 'talks', 'awards', 'la-cambre', 'exhibition-pass'],
    tabs: [
      { slug: 'talks', segment: { fr: 'conferences' }, label: 'tabs.talks' },
      // The award ceremony: a tab of its own since the client's mock-up of
      // 2026-09-16 (backend request #3), no longer a link to the art prize
      // awards - that page carries the link as a button. The old site never
      // had this page, so the segments are simply translated.
      { slug: 'awards', segment: { fr: 'remise-des-prix', nl: 'prijsuitreiking' }, label: 'tabs.awardCeremony' },
      { slug: 'la-cambre', label: 'tabs.laCambre' },
      {
        slug: 'exhibition-pass',
        segment: { fr: 'pass-expositions', nl: 'tentoonstellingspas' },
        label: 'tabs.exhibitionPass',
        ownContent: true,
      },
      // The fair's off-programme trail through Brussels venues (Léonie,
      // WhatsApp and Figma, 2026-12-18). The name is the trail's own, in
      // every language, and so is the address. Its venues are `cityVenue`
      // documents; the lead, dates and "about" stack are the tab's page.
      { slug: 'ceramic-and-the-city', label: 'tabs.ceramicCity', ownContent: true },
      // VIP left this hub for one of its own (Figma VIP frames, 2026-09-17).
    ],
  },
  /**
   * The VIP hub: the about tab is public and carries the "enter your code"
   * box; the three others are locked (docs/vip-access.md). `access` is the
   * locked state the gate redirects to - "VIP already? / not a VIP yet?" -
   * and has no pill. The hub segment stays "vip" in every language: the
   * on-demand route the Worker serves the locked tabs from is
   * `/[lang]/vip/[tab]`, which needs a fixed word there.
   */
  vip: {
    route: 'vip',
    title: 'nav.vip',
    tabs: [
      { slug: 'about', segment: { fr: 'a-propos', nl: 'over' }, label: 'tabs.about' },
      { slug: 'programme', segment: { nl: 'programma' }, label: 'tabs.vipProgramme', locked: true },
      { slug: 'lounge', label: 'tabs.vipLounge', locked: true },
      { slug: 'hotel-deal', segment: { fr: 'offre-hotel', nl: 'hotelaanbod' }, label: 'tabs.hotelDeal', locked: true },
      { slug: 'access', segment: { fr: 'acces', nl: 'toegang' }, label: 'tabs.vipAccess', hidden: true },
    ],
  },
  partners: {
    route: 'partners',
    segment: { fr: 'partenaires' },
    title: 'nav.partners',
    tabs: [
      /* Gilles' order of 2026-10-03: main partner, partners, institutions,
         hotel. Main partner stays first - the first tab is the hub root,
         so moving it would move /partners itself. */
      { slug: 'main', segment: { fr: 'partenaire-principal', nl: 'hoofdpartner' }, label: 'tabs.mainPartner' },
      { slug: 'event', segment: { fr: 'partenaires-evenement', nl: 'eventpartners' }, label: 'tabs.eventPartners' },
      { slug: 'institutions', segment: { nl: 'instellingen' }, label: 'tabs.institutions' },
      { slug: 'hotel', label: 'tabs.hotel' },
      // The designer's annotated frame of 2026-09-17 crosses this pill out
      // (backend request #10): media partners are listed on the about hub's
      // press & media tab instead. Kept built, without a pill, because the
      // old site's /partners/media and its translations redirect onto it -
      // and the `media` tier itself is untouched.
      { slug: 'media', segment: { fr: 'medias' }, label: 'tabs.media', hidden: true },
    ],
  },
  visit: {
    route: 'visit',
    // Both the old site's own addresses, French translated and Dutch not.
    segment: { fr: 'infos-pratiques', nl: 'visitors-info' },
    title: 'nav.visit',
    pageTabs: true,
    tabs: [
      { slug: 'practical-info', segment: { fr: 'infos-pratiques', nl: 'visitors-info' }, label: 'tabs.practicalInfo' },
      // "food & drinks" is the label in all three locales; the URL follows it.
      { slug: 'food-drinks', label: 'tabs.foodDrinks' },
      { slug: 'floor-plan', segment: { fr: 'plan', nl: 'plattegrond' }, label: 'tabs.floorPlan' },
      { slug: 'faq', label: 'tabs.faq' },
    ],
  },
  about: {
    route: 'about',
    segment: { fr: 'a-propos', nl: 'over' },
    title: 'nav.about',
    pageTabs: true,
    tabs: [
      { slug: 'the-fair', label: 'tabs.theFair' },
      // The old site's French, superseded by the "comité consultatif" label
      // but still the address people have; its Dutch was never translated.
      { slug: 'advisory-board', segment: { fr: 'comite-strategique', nl: 'adviesraad' }, label: 'tabs.advisoryBoard' },
      // "contact & team" (client feedback and Figma, 2026-09-24): the old
      // /contact page merged into the team tab, which /contact now forwards
      // to. Slug and address stay `team`, which the page document and the
      // old site's redirects use.
      { slug: 'team', segment: { fr: 'equipe' }, label: 'tabs.contact' },
      // The press & media pill that led from here to its own hub came off on
      // 2026-09-24 (client feedback); the hub has its own row in the menu.
    ],
  },
  /**
   * Press & media (the designer's hand-off of 2026-09-21, backend request
   * #19): stories, press, photos & videos, media partners, each a tab with
   * a page document for its lead(s). The old site never had these pages,
   * so the segments are simply translated; `press` keeps the old site's
   * French and Dutch press slugs. The media partners the partners hub no
   * longer lists (request #10) are the last tab.
   */
  'press-media': {
    route: 'press-media',
    segment: { fr: 'presse-medias', nl: 'pers-media' },
    title: 'tabs.pressMedia',
    pageTabs: true,
    tabs: [
      /* Stories first again, as the frames draw the band (2026-10-08, with
         Leonie's interview page). It was moved last on 2026-10-03 so that it
         would disappear pill-and-route while the client kept its page
         unpublished for the launch - the first tab can never drop, being the
         hub root that `tabHasPage` always keeps. Putting it back in front is
         therefore also the decision that stories is on the site for good, and
         it wants `page-press-media-stories` published: unpublished, the hub
         root renders the cards with no lead above them.
         /press-media/press is a built address again rather than the hub root,
         which is what PAGE_TAB_HUBS in scripts/legacy-redirects.mjs sends the
         old URLs to. */
      { slug: 'stories', segment: { fr: 'recits', nl: 'verhalen' }, label: 'press.stories' },
      { slug: 'press', segment: { fr: 'presse', nl: 'pers' }, label: 'tabs.press' },
      { slug: 'photos-videos', segment: { nl: 'fotos-videos' }, label: 'press.photosVideos' },
      { slug: 'media-partners', segment: { fr: 'partenaires-medias', nl: 'mediapartners' }, label: 'press.mediaPartners' },
    ],
  },
};

/** Partner tab → partner tier(s) it lists. */
export const PARTNER_TABS: Record<string, string[]> = {
  main: ['main'],
  /* The institutions tab carried the institutional tier alone until
     Felicie asked for three filters under the title - "institutions",
     "organizations" and "exhibition pass" (2026-10-06). They are the tiers
     themselves, so the tab lists all three and the pills narrow it; a tier
     with no partner yet simply gives an empty pill. `exhibition-pass` was
     listed on the event tab too until the client asked for it to show on
     institutions alone (2026-10-12). */
  institutions: ['institutional', 'organization', 'exhibition-pass'],
  hotel: ['hotel'],
  event: ['event', 'supplier'],
  media: ['media'],
};

/* ------------------------------------------------------------ segments */

/** The URL segment for a hub in one language; the identifier if untranslated. */
export function hubSegment(route: string, lang: LocaleId = DEFAULT_LOCALE): string {
  const hub = HUBS[route];
  return hub?.segment?.[lang] ?? hub?.route ?? route;
}

/** The URL segment for a tab in one language; the identifier if untranslated. */
export function tabSegment(route: string, tab: string, lang: LocaleId = DEFAULT_LOCALE): string {
  const found = HUBS[route]?.tabs.find((x) => x.slug === tab);
  return found?.segment?.[lang] ?? found?.slug ?? tab;
}

/** Hub identifier for a URL segment in one language, for the `[hub]` route. */
export function hubFromSegment(segment: string, lang: LocaleId): string | null {
  return Object.keys(HUBS).find((route) => hubSegment(route, lang) === segment) ?? null;
}

/** Tab identifier for a URL segment in one language. The hub root is its first tab. */
export function tabFromSegment(route: string, segment: string | undefined, lang: LocaleId): string {
  const hub = HUBS[route];
  if (!segment) return hub.tabs[0].slug;
  return hub.tabs.find((x) => !x.link && tabSegment(route, x.slug, lang) === segment)?.slug ?? segment;
}

/* --------------------------------------------------------------- paths */

/**
 * Path of a tab inside a hub, with the first tab collapsing onto the hub
 * root. Locale-less, so `localePath` adds the language prefix.
 */
export function hubTabPath(route: string, tab?: string, lang: LocaleId = DEFAULT_LOCALE): string {
  const hub = HUBS[route];
  const base = hubSegment(route, lang);
  if (!hub || !tab || hub.tabs[0]?.slug === tab) return base;
  return `${base}/${tabSegment(route, tab, lang)}`;
}

/** Every locale's path for one tab, for the `altPaths` that drive hreflang. */
export function hubAltPaths(route: string, tab?: string): Partial<Record<LocaleId, string>> {
  return Object.fromEntries(LOCALE_IDS.map((l) => [l, hubTabPath(route, tab, l)])) as Partial<
    Record<LocaleId, string>
  >;
}

/** Where a tab's pill points: its own page, or, for a link tab, the other hub. */
export function hubTabHref(route: string, tab: HubTab, lang: LocaleId = DEFAULT_LOCALE): string {
  return tab.link ? hubTabPath(tab.link.route, tab.link.tab, lang) : hubTabPath(route, tab.slug, lang);
}

/**
 * Static paths for the shared `[hub]/[...tab]` route: every hub, every own
 * tab, every locale, each carrying that locale's segments. Link tabs have no
 * page of their own. `props` hands the route the identifiers, so nothing
 * downstream has to translate a segment back.
 *
 * Locked tabs are left out of a production build: a static file would be
 * served to anyone, gate or no gate. The Worker renders them on request
 * (src/integrations/vip-routes.mjs). `astro dev` has no Worker, so there
 * they are built like any other tab and open without a code.
 *
 * `pages` holds each `pageTabs` hub's published pages (getHubPages); a tab
 * of such a hub whose page is missing from it is not built (`tabHasPage`).
 */
export function hubRouteParams(
  locales: readonly LocaleId[],
  {
    includeLocked = !import.meta.env.PROD,
    pages = {} as Record<string, any[]>,
    has = {} as Record<string, boolean>,
  } = {},
) {
  return locales.flatMap((lang) =>
    Object.keys(HUBS).flatMap((route) =>
      HUBS[route].tabs
        .filter((tab) => !tab.link && (includeLocked || !tab.locked))
        .filter((tab) => tabHasPage(route, tab, pages[route] ?? [], has))
        .map((tab, i) => ({
          params: {
            lang,
            hub: hubSegment(route, lang),
            tab: i === 0 ? undefined : tabSegment(route, tab.slug, lang),
          },
          props: { route, tab: tab.slug },
        })),
    ),
  );
}

/** The `page` document that carries a tab's text, matched on its English slug. */
export function pageForTab(pages: any[], slug: string) {
  return pages.find((p) => p?.slugs?.en === slug) ?? null;
}

/**
 * Whether a tab is on the site: always, unless its hub is `pageTabs` and its
 * page is missing from `pages` - unpublished, since a build only sees
 * published documents. A preview render reads drafts, so there the tab stays.
 */
export function tabHasPage(route: string, tab: HubTab, pages: any[], has: Record<string, boolean> = {}) {
  const hub = HUBS[route];
  if (!hub?.pageTabs || tab.link || tab === hub.tabs[0]) return true;
  // A tab that carries its own documents is on the site once it has either
  // them or a page - its lead is a page field, its list is not (#48).
  if (tab.ownContent && has[`${route}/${tab.slug}`]) return true;
  return !!pageForTab(pages, tab.slug);
}

/* ----------------------------------------------------------------- VIP */

/** The locked tab a locale-prefixed pathname points at, or null: `/fr/vip/programme/` → "programme". */
export function lockedTabFromPath(pathname: string): { lang: LocaleId; tab: string } | null {
  const [lang, hub, segment, ...rest] = pathname.split('/').filter(Boolean);
  if (!lang || !(LOCALE_IDS as readonly string[]).includes(lang) || rest.length) return null;
  if (hub !== hubSegment('vip', lang as LocaleId) || !segment) return null;
  const tab = HUBS.vip.tabs.find((x) => x.locked && tabSegment('vip', x.slug, lang as LocaleId) === segment);
  return tab ? { lang: lang as LocaleId, tab: tab.slug } : null;
}

/**
 * Every locked tab's path in every language, with and without the trailing
 * slash - what `_routes.json` sends to the Worker and robots.txt disallows.
 */
export function lockedPaths(): string[] {
  return LOCALE_IDS.flatMap((lang) =>
    HUBS.vip.tabs
      .filter((tab) => tab.locked)
      .flatMap((tab) => {
        const path = `/${lang}/${hubTabPath('vip', tab.slug, lang)}`;
        return [path, `${path}/`];
      }),
  );
}

/** The access page's path in every language, for robots.txt. */
export function accessPaths(): string[] {
  return LOCALE_IDS.map((lang) => `/${lang}/${hubTabPath('vip', 'access', lang)}/`);
}
