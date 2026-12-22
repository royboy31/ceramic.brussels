import type { LocaleId } from './locales';
import { currentClient, isPreview, previewFetch, isLive } from './previewContext';
import { DEFAULT_LOCALE } from './locales';
// Which gallery pages the build actually writes is half a launch decision:
// see EXHIBITOR_SHOWN below.
import { PAST_EDITIONS_PUBLIC } from '../components/launch';

/**
 * All GROQ lives here so the pages stay readable and every query resolves
 * localised fields the same way: ask for the requested language, fall back to
 * English rather than rendering an empty string.
 *
 * Shapes are documented next to each helper. A field a page needs that is not
 * returned here has to be added here - never by querying from a page.
 */

const localised = (field: string) => `coalesce(${field}[$lang], ${field}.${DEFAULT_LOCALE})`;

/**
 * A localised field together with the Style tab an editor set on it, as two
 * keys: `name` holds the text as before, `nameStyle` the styling or null.
 *
 * Emitting a second key rather than changing the shape of the first is what
 * keeps this additive - every component that already reads `title` keeps
 * working untouched, and only the ones that opt in to `titleStyle` render it.
 */
/**
 * A field that was a plain string and is now localised: the localised value,
 * else the old string as it was, so the page reads both shapes while a
 * migration runs (the moderator, 2026-12-07).
 */
const localisedOrPlain = (field: string) => `coalesce(${field}[$lang], ${field}.${DEFAULT_LOCALE}, ${field})`;

const styled = (name: string, field: string = name) =>
  `"${name}": ${localised(field)}, "${name}Style": ${field}.style`;

/** Image with everything SanityImage.astro needs, plus the caption parts. */
const IMAGE = `{
  ...,
  alt,
  caption,
  workTitle,
  year,
  credit,
  "lqip": asset->metadata.lqip,
  "dimensions": asset->metadata.dimensions
}`;

const SEO = `{
  ${styled('title', 'seo.title')},
  ${styled('description', 'seo.description')},
  "noIndex": seo.noIndex,
  "ogImage": seo.ogImage ${IMAGE}
}`;

/**
 * The current edition - the one and only place the site decides which that is.
 *
 * Exactly one edition should carry `isCurrent`, and nothing in the dataset
 * enforces it. On 2026-10-01 two did, and the seven queries that each ran
 * their own `*[isCurrent == true][0]` **with no ordering** could have
 * disagreed: GROQ gives no guaranteed order there, so the homepage, the
 * programme, VIP, the partners and the key figures were each free to pick a
 * different year. Ordering by year makes a second current edition merely wrong
 * instead of unpredictable - the newest wins, consistently, everywhere - and
 * the Studio now warns on the field itself (`edition.ts`), which is where the
 * mistake is actually made.
 */
const CURRENT_EDITION = `*[_type == "edition" && isCurrent == true] | order(year desc)[0]`;

/**
 * The editors' switch, for filtering edition documents rather than exhibitors.
 * `showExhibitors` is deliberately not `isCurrent`: that flag also drives the
 * homepage, the programme, VIP, the partners and the key figures, so 2027 stays
 * the current edition while its gallery list is still being typed in
 * (request #33, Tiphaine 2026-09-30: "the 2027 galleries are not visible yet").
 *
 * **A past edition is always shown; only the current one can be held back.**
 * The first version of this read "shown if any edition has the switch on and
 * this one does", which had a cliff in it: ticking 2026 alone un-built 2025's
 * and 2024's gallery pages and collapsed the year row to a single year. The
 * switch exists to keep an edition private *before* its fair, which is only
 * ever the current one, so that is all it governs. Nothing an editor does to a
 * past edition can take its galleries off the site.
 */
const EDITION_SHOWN = `(showExhibitors == true || isCurrent != true)`;

/**
 * The year /exhibitors opens on: the newest edition whose galleries are shown,
 * or the current one while none is. The year row offers the rest.
 */
const LANDING_YEAR = `coalesce(
  (*[_type == "edition" && ${EDITION_SHOWN} && defined(year)] | order(year desc)[0].year),
  (${CURRENT_EDITION}.year)
)`;

/**
 * Whether an exhibitor's gallery page **exists on the site**, for any query
 * that links to one. Goes inside an exhibitor filter; `edition` is the
 * exhibitor's own.
 *
 * Two things decide that, and for a long time this only knew about one of them:
 *
 * - `EDITION_SHOWN` - the editors' switch, which holds the current edition's
 *   galleries back until its list is typed in;
 * - `PAST_EDITIONS_PUBLIC` - the launch switch, which while it is off builds
 *   **only the landing year's** gallery pages (`[year]/[slug].astro` filters
 *   `getStaticPaths` to `landingYear`, and `launch.ts` says so: *"a past
 *   edition's gallery pages are not built at all - no rule points at one, so
 *   nothing breaks"*).
 *
 * That last sentence was the bug. A rule did point at one: this projection.
 * While `PAST_EDITIONS_PUBLIC` was off *and* the landing year was a past
 * edition the two agreed by accident - 2026 was both the newest past edition
 * and the year whose pages were built - so nothing showed. Flipping the 2027
 * galleries on (2026-10-28) moved the landing year to the current edition and
 * un-built every 2026 page, and the disagreement surfaced on /artists:
 * **158 of 243 artists linked to a gallery page that no longer existed**, and
 * every one of those rows printed its 2026 booth beside the artist's name
 * (Léonie, 2026-10-28: *"Kato Mami is written as A22 but that is the A22 from
 * 2026 which is not the same as 2027"*). The art prize laureates, the
 * programme's speakers, an award's winning gallery and every artist linked
 * from rich text had the same broken link.
 *
 * So it is one rule now: an exhibitor is shown if the page that would be
 * linked is one the build writes. While previous editions are off, that is the
 * landing year alone - which covers the current edition too, since the landing
 * year *is* the current year once its switch is on.
 */
const EXHIBITOR_SHOWN = PAST_EDITIONS_PUBLIC
  ? `(edition->showExhibitors == true || edition->isCurrent != true)`
  : `(edition->year == ${LANDING_YEAR})`;

/** What links.ts needs to know where a linked document lives. */
/**
 * The gallery an artist's name leads to, since artists have no page of their
 * own (client feedback, 2026-09-22): the exhibitor presenting them at the
 * current edition, or failing that the most recent one, with what
 * `exhibitorPath` needs. Null for an artist no exhibitor lists - a laureate
 * or a past guest of honour - whose name is then plain text.
 * `^` is the artist being projected, so this goes inside an artist projection.
 */
const ARTIST_GALLERY = `"gallery": *[_type == "exhibitor" && references(^._id) && ${EXHIBITOR_SHOWN}]
  | order(coalesce(edition->isCurrent, false) desc, edition->year desc)[0]{
    _id, name, "slug": slug.current, "year": edition->year, "current": edition->isCurrent == true
  }`;

const LINK_TARGET = `{
  _id,
  _type,
  "slug": coalesce(slug.current, slug[$lang].current, slug.${DEFAULT_LOCALE}.current),
  // A hub tab or listing page lives at its hub's path, not at its slug;
  // a past exhibitor under its year. links.ts works out which.
  section,
  "tab": slug.${DEFAULT_LOCALE}.current,
  tier,
  "year": edition->year,
  "current": edition->isCurrent == true,
  // A link to an artist lands on their gallery.
  _type == "artist" => { ${ARTIST_GALLERY} }
}`;

/** A `link` object resolved to something a template can render directly. */
const LINK = `{
  kind,
  path,
  route,
  anchor,
  ${styled('label')},
  // The French or Dutch address where the editor gave one (link.ts).
  "external": coalesce(select($lang == "fr" => externalFr, $lang == "nl" => externalNl), external),
  "internal": internal->${LINK_TARGET}
}`;

const VIDEO = `{
  url,
  ${styled('title')},
  hideTitle,
  poster ${IMAGE}
}`;

// `link` (request #25): the homepage grid makes a linked figure clickable.
const KEY_FIGURES = `keyFigures[]{ _key, value, ${styled('label')}, "link": link ${LINK} }`;

/**
 * Whether a person serves in a given year (#46). `editions` is the array one
 * person carries for every year on a jury or team; `edition` is the single
 * reference it replaced, still read so an unmigrated draft does not silently
 * drop off a page. A person with neither is year-less - the advisory board.
 * `year` is a GROQ expression, not a value, so both call sites can pass
 * their own ("$year", the current edition's).
 */
const personInYear = (year: string) =>
  `((!defined(edition) && count(coalesce(editions, [])) == 0)
    || edition->year == ${year}
    || count(editions[@->year == ${year}]) > 0)`;

const PERSON = `{
  _id, name, groups, countryCode, website, instagram, email, phone, order,
  "years": editions[]->year,
  "year": coalesce(edition->year, editions[0]->year),
  ${styled('role')},
  ${styled('bio')},
  portrait ${IMAGE}
}`;

const PARTNER = `{
  _id, name, tier, url, instagram, order,
  // The "read the interview" button an editor switches on by filling the
  // link and off with the tick under it (Félicie, 2026-10-14).
  "interviewLink": interviewLink ${LINK},
  interviewButtonHidden,
  ${styled('subtitle')},
  ${styled('description')},
  ${styled('currentExhibition')},
  "editions": editions[]->year,
  logo ${IMAGE},
  // The wide mark the header draws beside "main partner"; only the main
  // partner has one (Header.astro falls back to the shipped artwork).
  headerLockup ${IMAGE},
  // The editor's own correction to this logo's size (#11), applied on top of
  // the slot the page works out from the file's aspect ratio.
  logoScale,
  "images": images[] ${IMAGE}
}`;

/** Partners that are not scoped to an edition, or are scoped to the current one. */
const PARTNER_IS_LISTED = `(!defined(editions) || count(editions) == 0 || count(editions[@->isCurrent == true]) > 0)`;

const NEWS_CARD = `{
  _id, publishedAt, category,
  // A press release's edition, for the "sort by" pills on press & media (#22).
  "edition": edition->year,
  // A release attached as a file: the press tab's language pills open the
  // PDF itself where one exists (Félicie, 2026-10-01).
  "pdfs": { "en": pdfs.en.asset->url, "fr": pdfs.fr.asset->url, "nl": pdfs.nl.asset->url },
  "slug": slug.current,
  ${styled('title')},
  ${styled('excerpt')},
  cover ${IMAGE}
}`;

/**
 * The page builder: one projection for every block type, keyed on `_type`.
 * Hidden blocks are dropped here so no page has to remember to. Blocks that
 * pull from other content (people, key figures, news) are resolved in place,
 * so a page renders from this one result.
 *
 * Adding a block type means adding a branch here, its schema in
 * src/sanity/schemaTypes/objects/pageBuilder.ts, and its component in
 * src/components/sections/.
 *
 * SECTION_FIELDS is the projection alone, so a second builder field (the
 * platform page's `aside`) reads the same branches.
 */
const SECTION_FIELDS = `{
  _key, _type, anchor,
  _type == "contentSection" => {
    layout,
    ${styled('heading')},
    ${styled('body')},
    "images": images[] ${IMAGE},
    "links": links[] ${LINK}
  },
  _type == "imageTextSection" => {
    imageSide,
    image ${IMAGE},
    ${styled('heading')},
    ${styled('body')},
    "links": links[] ${LINK}
  },
  _type == "gallerySection" => {
    columns, captions,
    ${styled('heading')},
    "images": images[] ${IMAGE}
  },
  _type == "slideshowSection" => {
    aspect,
    ${styled('heading')},
    "images": images[] ${IMAGE}
  },
  _type == "videoSection" => {
    ${styled('heading')},
    ${styled('text')},
    "video": select(
      defined(video.url) => video ${VIDEO},
      *[_type == "edition" && defined(film.url)] | order(year desc)[0].film ${VIDEO}
    )
  },
  _type == "quoteSection" => {
    ${styled('quote')},
    ${styled('attribution')}
  },
  _type == "spotlight" => {
    ${styled('kicker')},
    ${styled('headline')},
    "link": link ${LINK},
    image ${IMAGE},
    "images": images[] ${IMAGE}
  },
  _type == "bannerSection" => {
    style,
    ${styled('text')},
    "link": link ${LINK},
    image ${IMAGE}
  },
  _type == "linksSection" => {
    variant,
    "links": links[] ${LINK}
  },
  _type == "headingSection" => {
    ${styled('title')},
    // Big or smaller, as the frame has two of them.
    level
  },
  _type == "applicationFormSection" => {
    ${styled('heading')},
    ${styled('note')},
    "form": *[_type == "siteSettings"][0]{
      "open": applications.open,
      "closedMessage": ${localised('applications.closedMessage')},
      "successMessage": ${localised('applications.successMessage')},
      "successSlugs": applications.successPage->{ "en": slug.en.current, "fr": slug.fr.current, "nl": slug.nl.current },
      "contact": coalesce(applications.recipient, contactEmail)
    }
  },
  _type == "newsletterSection" => {
    ${styled('heading')},
    ${styled('note')},
    // Only the address the failure state names; the confirmation email is
    // the route's side (src/server/routes/newsletter.ts).
    "contact": *[_type == "siteSettings"][0].contactEmail
  },
  _type == "peopleSection" => {
    group,
    ${styled('heading')},
    "people": select(
      defined(group) => *[_type == "person" && ^.group in groups
        && ${personInYear(`${CURRENT_EDITION}.year`)}]
        | order(order asc, name asc) ${PERSON},
      people[]-> ${PERSON}
    )
  },
  _type == "partnersSection" => {
    display, tier,
    ${styled('heading')},
    ${styled('body')},
    "partners": select(
      defined(tier) => *[_type == "partner" && tier == ^.tier && ${PARTNER_IS_LISTED}]
        | order(order asc, name asc) ${PARTNER},
      partners[]-> ${PARTNER}
    )
  },
  _type == "keyFiguresSection" => {
    image ${IMAGE},
    "link": link ${LINK},
    // The edition the editor picked, or the newest one that has figures.
    "edition": select(
      defined(edition) => edition->{ year, "keyFigures": ${KEY_FIGURES} },
      *[_type == "edition" && count(keyFigures) > 0] | order(year desc)[0]{ year, "keyFigures": ${KEY_FIGURES} }
    )
  },
  _type == "newsSection" => {
    count,
    ${styled('heading')},
    "items": *[_type == "newsItem" && publishedAt <= now()] | order(publishedAt desc)[0...6] ${NEWS_CARD}
  },
  _type == "spacerSection" => {
    size
  },
  _type == "faqSection" => {
    ${styled('heading')},
    "items": items[]{ _key, category, ${styled('question')}, ${styled('answer')} }
  },
  _type == "agendaSection" => {
    ${styled('heading')},
    "entries": entries[]{
      _key, kind, date, endDate,
      "label": ${localised('label')},
      "text": ${localised('text')},
      "link": link ${LINK}
    }
  },
  _type == "formsSection" => {
    "forms": forms[]{
      _key,
      "link": link ${LINK},
      "text": ${localised('text')},
      "deadline": ${localised('deadline')}
    }
  },
  _type == "embedSection" => {
    // Localised since 2026-10-23 (the FR exhibitor guide is its own book);
    // the bare url at the end keeps embeds saved as a plain string working
    // until the migration wraps them.
    "url": coalesce(url[$lang], url.${DEFAULT_LOCALE}, url), height,
    "downloadUrl": coalesce(download[$lang].asset->url, download.${DEFAULT_LOCALE}.asset->url),
    "downloadName": coalesce(download[$lang].asset->originalFilename, download.${DEFAULT_LOCALE}.asset->originalFilename),
    "downloadLabel": ${localised('downloadLabel')},
    ${styled('heading')}
  }
}`;

const SECTIONS = `sections[hidden != true]${SECTION_FIELDS}`;

export type Params = { lang: LocaleId; [key: string]: unknown };

/**
 * One request per distinct query for the life of a build.
 *
 * Base.astro asks for the settings, the navigation and the current edition
 * on every page, and a build renders ~700 pages, so without this a build
 * sent the same handful of queries nearly three thousand times - enough,
 * across the branch previews of a working week, to use up the free plan's
 * monthly request quota (2026-09-05). The content cannot change under a
 * build, so the first answer is the right answer for every page.
 *
 * Not in `astro dev`, where the process lives for hours and an edit in the
 * Studio should show on the next reload. Not in a preview render either: it
 * reads drafts through a different client and must see every keystroke.
 */
const memo = new Map<string, Promise<unknown>>();

/**
 * How many requests a build may make before it is stopped.
 *
 * Shared queries run once thanks to the memo, but every exhibitor and artist
 * page asks for its own document by slug, in each language, so a build makes
 * about a thousand distinct requests (2026-09-06: 216 exhibitors and 44
 * artists). The per-page regression this exists to catch made 3,500-4,500,
 * which is what emptied the first project's monthly quota in four days. The
 * ceiling sits between the two with room for the 2027 exhibitor list; raise
 * it when the content grows past it, not when a query is added to Base.astro.
 * The total is printed when the build exits.
 */
const BUILD_REQUEST_CEILING = 2500;
let buildRequests = 0;
if (import.meta.env.PROD && typeof process !== 'undefined' && typeof process.on === 'function') {
  process.on('exit', () => {
    if (buildRequests) console.log(`[sanity] ${buildRequests} request(s) made during this build`);
  });
}

// `currentClient` is the build-time client, or the drafts-reading one inside a
// preview request - see src/lib/previewContext.ts.
function run<T>(query: string, params: Record<string, unknown> = {}): Promise<T> {
  if (isPreview()) return previewFetch<T>(query, params);
  if (!import.meta.env.PROD || isLive()) return currentClient().fetch<T>(query, params);
  const key = `${query}\u0000${JSON.stringify(params)}`;
  let pending = memo.get(key) as Promise<T> | undefined;
  if (!pending) {
    if (++buildRequests > BUILD_REQUEST_CEILING) {
      throw new Error(
        `[sanity] this build has made more than ${BUILD_REQUEST_CEILING} requests; ` +
          'a query is being run per page instead of once - route it through run() with stable params',
      );
    }
    pending = currentClient().fetch<T>(query, params);
    // A failed request is not an answer; let the next caller try again.
    pending.catch(() => memo.delete(key));
    memo.set(key, pending);
  }
  return pending;
}

/* ------------------------------------------------------------------ site */

/**
 * Every document a "link to this site" in rich text can point at, with where
 * it lives. Rich text comes back raw from every query that selects it, so a
 * reference inside it is not followed there; PortableText.astro looks it up
 * here instead - one request per language for the whole build, rather than a
 * projection repeated on every rich-text field.
 */
export function getLinkTargets(lang: LocaleId) {
  return run<any[]>(
    `*[_type in ["page", "exhibitor", "artist", "newsItem", "partner", "story"] && !(_id in path("drafts.**"))] ${LINK_TARGET}`,
    { lang },
  );
}

export function getSettings(lang: LocaleId) {
  return run<any>(
    `*[_type == "siteSettings"][0]{
      siteName,
      copyright,
      ${styled('tagline')},
      contactEmail,
      // The organiser block at the foot of about -> contact (#13).
      ${styled('organiserText')},
      "organiserLink": organiserLink ${LINK},
      postalAddress,
      newsletterUrl,
      instagramUrl,
      linkedinUrl,
      facebookUrl,
      youtubeUrl,
      applicationsUrl,
      pressEmail,
      pressKitUrl,
      "pressContacts": pressContacts[]{ _key, name, email, url, instagram, ${styled('region')} },
      // The pill beside the collectors' voices lead (#21).
      "collectorsVoicesLink": collectorsVoicesLink ${LINK},
      "faq": faq[]{ _key, category, ${styled('question')}, ${styled('answer')} },
      "practicalInfo": {
        "venueName": practicalInfo.venueName,
        "address": practicalInfo.address,
        "mapUrl": practicalInfo.mapUrl,
        ${styled('intro', 'practicalInfo.intro')},
        "heroImage": practicalInfo.heroImage ${IMAGE},
        "access": practicalInfo.access[]{ _key, ${styled('mode')}, ${styled('text')} },
        ${styled('accessibility', 'practicalInfo.accessibility')},
        "hotelDeal": {
          // The panel's bold line, split off from the paragraph (#16).
          ${styled('rate', 'practicalInfo.hotelDeal.rate')},
          ${styled('text', 'practicalInfo.hotelDeal.text')},
          // The VIP rate paragraph, kept apart from the public description
          // above: it carries the hotel code.
          ${styled('rateText', 'practicalInfo.hotelDeal.rateText')},
          "url": practicalInfo.hotelDeal.url,
          "partner": practicalInfo.hotelDeal.partner->{ _id, name, url, logo ${IMAGE}, "images": images[] ${IMAGE} }
        },
        "images": practicalInfo.images[] ${IMAGE}
      },
      "defaultSeo": ${SEO.replace(/seo\./g, 'defaultSeo.')}
    }`,
    { lang },
  );
}

/**
 * Pages that opted into the fallback menu, ordered. Standalone pages only -
 * hub tabs are reached through their hub.
 */
export function getNavPages(lang: LocaleId) {
  return run<any[]>(
    `*[_type == "page" && !defined(section) && (defined(navLabel[$lang]) || defined(navLabel.${DEFAULT_LOCALE}))]
      | order(order asc){
      ${styled('label', 'navLabel')},
      "slug": coalesce(slug[$lang].current, slug.${DEFAULT_LOCALE}.current)
    }[defined(slug)]`,
    { lang },
  );
}

const NAV_TARGET = `
  kind,
  path,
  route,
  anchor,
  url,
  ${styled('label')},
  "pageSlug": coalesce(page->slug[$lang].current, page->slug.${DEFAULT_LOCALE}.current),
  "pageSection": page->section,
  "pageTab": page->slug.${DEFAULT_LOCALE}.current
`;

const NAV_ITEMS = `{
  _key,
  ${NAV_TARGET},
  "children": children[]{ _key, ${NAV_TARGET} }
}`;

/**
 * Editor-controlled menu. Returns null when no navigation document exists or it
 * has no items, so the layout can fall back to a built-in menu rather than
 * rendering nothing. Each item may carry `children` - the small sub-items in
 * the menu overlay.
 */
export function getNavigation(lang: LocaleId) {
  return run<{ items: any[]; footerItems: any[] } | null>(
    `*[_type == "navigation"][0]{
      "items": items[] ${NAV_ITEMS},
      "footerItems": footerItems[] ${NAV_ITEMS}
    }`,
    { lang },
  );
}

/* -------------------------------------------------------------- homepage */

/**
 * The curated homepage. Key figures and the film come from the current
 * edition; everything else is picked by an editor on the homepage document.
 */
export function getHomepage(lang: LocaleId) {
  return run<any>(
    `*[_type == "homepage"][0]{
      _id, _type,
      heroImage ${IMAGE},
      "heroImages": heroImages[] ${IMAGE},
      ${styled('heroText')},
      "heroLink": heroLink ${LINK},
      "quickLinks": quickLinks[] ${LINK},
      "sections": ${SECTIONS},
      "seo": ${SEO}
    }`,
    { lang },
  );
}

/* --------------------------------------------------------------- edition */

const EDITION_CORE = `
  _id, _type, year, startDate, endDate, venue, isCurrent, showExhibitors,
  ticketsUrl, catalogueUrl, overviewUrl, pressClipsUrl,
  ${styled('title')},
  ${styled('ordinal')},
  ${styled('countryFocus')},
  ${styled('intro')},
  cover ${IMAGE},
  datesMark ${IMAGE},
  venueMap ${IMAGE},
  "guestOfHonour": guestOfHonour->{ _id, name, "slug": slug.current, portrait ${IMAGE} },
  "keyFigures": ${KEY_FIGURES}
`;

/**
 * The edition flagged current, with everything the homepage and visitors-info
 * page need: hours, tickets, figures, film, gallery.
 */
export function getCurrentEdition(lang: LocaleId) {
  return run<any>(
    `${CURRENT_EDITION}{
      ${EDITION_CORE},
      ${styled('lastEntry')},
      ${styled('ticketsNote')},
      "fairMapUrl": fairMap.asset->url,
      "openingHours": openingHours[]{
        _key, date,
        ${styled('label')},
        "slots": slots[]{ _key, time, invitationOnly, ${styled('label')} }
      },
      "tickets": tickets[]{ _key, price, ${styled('name')}, ${styled('note')} },
      "film": film ${VIDEO},
      "images": images[] ${IMAGE}
    }`,
    { lang },
  );
}

export function getEditions(lang: LocaleId) {
  return run<any[]>(
    `*[_type == "edition"] | order(year desc){
      ${EDITION_CORE},
      "fairMapUrl": fairMap.asset->url,
      "film": film ${VIDEO},
      "images": images[] ${IMAGE},
      "exhibitorCount": count(*[_type == "exhibitor" && references(^._id)])
    }`,
    { lang },
  );
}

/**
 * Out of `getEditions`, which editions' galleries the site shows and which
 * year /exhibitors opens on (request #33). Pure, so the listing page, the
 * year pages and the year row under them share one rule; the GROQ side of it
 * is `EDITION_SHOWN` and `LANDING_YEAR` above.
 *
 * `years` is the year row: an edition is in it if its galleries are shown and
 * it has any, newest first, with `current` marking the one that lives at
 * /exhibitors rather than /exhibitors/<year>.
 */
export function exhibitorEditions(editions: any[]) {
  // `EDITION_SHOWN` in JS: a past edition always counts, the current one
  // only once its switch is on. `getEditions` returns newest first.
  //
  // This one deliberately does **not** honour `PAST_EDITIONS_PUBLIC`, where
  // `EXHIBITOR_SHOWN` does: the landing year is what that rule is written in
  // terms of, so reading the launch switch here would make the two circular.
  // The launch switch is applied where it belongs - on the year row
  // (`ExhibitorsListing.astro`) and on `getStaticPaths` of `[year]/[slug]`.
  const visible = editions.filter((e: any) => e.showExhibitors === true || e.isCurrent !== true);
  const landingYear: number | undefined =
    visible[0]?.year ?? editions.find((e: any) => e.isCurrent)?.year;
  return {
    landingYear,
    years: visible
      .filter((e: any) => e.exhibitorCount > 0)
      .map((e: any) => ({ year: e.year as number, current: e.year === landingYear })),
  };
}

/** The past editions' years, newest first, for their archive pages. */
export function getPastEditionYears() {
  return run<number[]>(`*[_type == "edition" && isCurrent != true && defined(year)] | order(year desc).year`);
}

/**
 * One past edition with everything its year pages show: the facts, the art
 * prize (laureates, awards, jury), the programme, the team, the photos and
 * the country focus - all read from the records that point at the edition,
 * so nothing is typed twice.
 *
 * This is the query behind `/[lang]/previous-editions/<year>` and all of its
 * tabs (`docs/previous-editions-plan.md`). One query per year page, not one
 * per tab: `run()` memoises it for the life of the build, so the seven tabs
 * of one year cost one request.
 *
 * Fields that do not exist yet are requested all the same and come back
 * undefined, so each tab renders what it has and lights up when the content
 * lands: `leadImages` and `highlights` (#33), `guestInstallation` (#34),
 * `focus` (#35), `publication` (#36). `archiveLeads` (#32) carries each tab's
 * own lead paragraph.
 */
export function getEditionArchive(lang: LocaleId, year: number) {
  return run<any>(
    `*[_type == "edition" && year == $year][0]{
      ${EDITION_CORE},
      "fairMapUrl": fairMap.asset->url,
      "film": film ${VIDEO},
      "images": images[] ${IMAGE},
      "exhibitorCount": count(*[_type == "exhibitor" && references(^._id)]),
      // BACKEND-REQUEST #32: a lead paragraph per tab.
      "archiveLeads": archiveLeads[]{ tab, ${styled('lead')} },
      // BACKEND-REQUEST #33: the overview's image pair and its highlights.
      "leadImages": leadImages[] ${IMAGE},
      // The text under the overview pictures (Léonie, 2026-11-18).
      ${styled('overviewText')},
      "highlights": highlights[]{ _key, ${styled('label')}, "link": link ${LINK} },
      // BACKEND-REQUEST #34: what the guest of honour showed that year.
      "guestInstallation": guestInstallation{
        ${styled('title')}, ${styled('text')}, author, "images": images[] ${IMAGE}
      },
      // BACKEND-REQUEST #36: the publication reader.
      // The reader in the page's language when that issue was printed in it
      // (urlFr / urlNl, Tiphaine 2026-11-17), the English one otherwise.
      "publication": publication{
        "url": select($lang == "fr" && defined(urlFr) => urlFr, $lang == "nl" && defined(urlNl) => urlNl, url),
        ${styled('title')}, cover ${IMAGE}
      },
      // The art prize tab's own slideshow (Tiphaine 2026-11-17); empty falls
      // back to the gallery in the component.
      "prizeImages": prizeImages[] ${IMAGE},
      ${styled('guestOfHonourLabel')},
      "guest": guestOfHonour->{
        _id, name, countryCode, "slug": slug.current, ${styled('nationality')}, ${styled('bio')}, portrait ${IMAGE}
      },
      "laureates": *[_type == "laureate" && references(^._id)] | order(order asc){
        _id, "artist": artist->{ name, instagram, members[]{ _key, name, instagram }, ${styled('nationality')}, "slug": slug.current, ${ARTIST_GALLERY} }
      },
      "awards": *[_type == "award" && family == "art-prize" && references(^._id)] | order(order asc){
        _id, ${styled('name')}, ${styled('outcome')}, ${styled('description')},
        "laureates": laureates[]->{ _id, name, "slug": slug.current, ${ARTIST_GALLERY} }
      },
      "jury": *[_type == "person" && "jury" in groups && references(^._id)] | order(order asc, name asc){
        _id, name, countryCode, website, instagram, ${styled('role')}
      },
      "people": *[_type == "person" && references(^._id) && count(groups[@ in ["team", "collaborator", "advisory-board"]]) > 0]
        | order(order asc, name asc){ _id, name, ${styled('role')} },
      // BACKEND-REQUEST #35: the country focus tab - its lead, its pictures
      // and the galleries it hosted.
      "focus": focus{
        ${styled('lead')}, "images": images[] ${IMAGE}, "talkImages": talkImages[] ${IMAGE},
        "galleries": galleries[]->{ _id, name, "slug": slug.current, "year": edition->year, "current": edition->isCurrent == true }
      },
      // The galleries the focus tab lists, when they are flagged on the
      // exhibitors rather than referenced from the edition (#35).
      "focusExhibitors": *[_type == "exhibitor" && references(^._id) && inCountryFocus == true]
        | order(lower(coalesce(sortName, name)) asc){
          _id, name, "slug": slug.current, "year": edition->year, "current": edition->isCurrent == true
        },
      // Every event, dated or not: 16 of 2025's 18 carry no startsAt
      // (BACKEND-REQUEST #39), and filtering on it here hid five sixths of
      // the programme. The undated ones sort last and the page lists them
      // under the day rows.
      "events": *[_type == "programmeEvent" && references(^._id)] | order(startsAt asc, lower(title.en) asc){
        _id, startsAt, section, "moderator": ${localisedOrPlain('moderator')},
        ${styled('title')}, ${styled('description')}, ${styled('speakersText')},
        "speakers": speakers[]->{ _id, _type, name, "slug": slug.current, _type == "artist" => { ${ARTIST_GALLERY} } }
      }
    }`,
    { lang, year },
  );
}

/**
 * Every past edition reduced to what the year band and `tabsFor` need: the
 * year, its ordinal and the counts that decide which tabs exist. One query
 * for the whole band, made once per build and memoised, rather than four
 * archive queries on every page.
 */
export function getPastEditionsIndex(lang: LocaleId) {
  return run<any[]>(
    `*[_type == "edition" && isCurrent != true && defined(year)] | order(year desc){
      year,
      ${styled('ordinal')},
      ${styled('countryFocus')},
      "guestOfHonour": guestOfHonour->{ name },
      ${styled('guestOfHonourLabel')},
      "publication": publication{ url },
      "exhibitorCount": count(*[_type == "exhibitor" && references(^._id)]),
      "laureateCount": count(*[_type == "laureate" && references(^._id)]),
      "eventCount": count(*[_type == "programmeEvent" && references(^._id)]),
      // What the focus tab would have to show. A country focus alone is not
      // enough to earn a pill: no past edition flags its galleries and no
      // past event has a section, so without this the tab is a pill onto an
      // empty page (BACKEND-REQUEST #35).
      "hasFocusLead": defined(focus.lead),
      "focusCount": count(*[_type == "exhibitor" && references(^._id) && inCountryFocus == true])
        + count(*[_type == "programmeEvent" && references(^._id) && section == "focus"])
    }`,
    { lang },
  );
}

/* ------------------------------------------------------------ exhibitors */

/**
 * A card's picture is the gallery's own list image, or failing that the first
 * of its images - but coalesce alone was not enough to say so.
 *
 * An editor can fill a figure's alt text and credit and never attach the
 * picture, which leaves listImage a present-but-assetless object, and a
 * present object is where coalesce stops. The fallback never ran, so the card
 * drew an empty frame beside a gallery holding four usable images: Andreae,
 * Vriend van Bavink Gallery and THIS IS NOT A WHITE CUBE, all three found on
 * the 2027 list the day it went up (2026-10-28). The select makes the asset
 * the test rather than the field, and gains those three without costing any
 * of the other 262 records across 2024-2026 its picture.
 */
const EXHIBITOR_CARD = `{
  _id, name, sortName, kind, booth, country, countryCode, city, website, instagram,
  soloShow, inCountryFocus,
  "slug": slug.current,
  "year": edition->year,
  "current": edition->isCurrent == true,
  ${styled('countryFocusLabel', 'edition->countryFocus')},
  "image": coalesce(select(defined(listImage.asset) => listImage), images[0]) ${IMAGE},
  "artists": artists[]->{ _id, name, "slug": slug.current },
  ${styled('artistsText')}
}`;

/**
 * The participants /exhibitors opens on, alphabetical by `sortName` then
 * `name`: the newest edition whose galleries are shown (`LANDING_YEAR`),
 * which is the current one until an editor says otherwise.
 */
export function getExhibitors(lang: LocaleId) {
  return run<any[]>(
    `*[_type == "exhibitor" && edition->year == ${LANDING_YEAR}]
      | order(lower(coalesce(sortName, name)) asc) ${EXHIBITOR_CARD}`,
    { lang },
  );
}

/** Participants of one edition, for the archive. */
export function getExhibitorsByYear(lang: LocaleId, year: number) {
  return run<any[]>(
    `*[_type == "exhibitor" && edition->year == $year]
      | order(lower(coalesce(sortName, name)) asc) ${EXHIBITOR_CARD}`,
    { lang, year },
  );
}

/**
 * Every exhibitor page to build. The old site kept one list per year
 * (/exhibitors, /exhibitors/2025, /exhibitors/2024), and a gallery that comes
 * back has one record per year, often on the same slug - so the current
 * edition's records live at /exhibitors/<slug> and a past edition's at
 * /exhibitors/<year>/<slug>, and no record hides behind another.
 */
export function getExhibitorPaths() {
  return run<{ current: string[]; past: { year: number; slug: string }[] }>(
    `{
      "current": *[_type == "exhibitor" && edition->isCurrent == true && ${EXHIBITOR_SHOWN} && defined(slug.current)].slug.current,
      "past": *[_type == "exhibitor" && edition->isCurrent != true && ${EXHIBITOR_SHOWN} && defined(slug.current) && defined(edition->year)]{
        "year": edition->year, "slug": slug.current
      }
    }`,
  );
}

const EXHIBITOR_FULL = `{
  _id, _type, name, sortName, kind, booth, country, countryCode, city, website, instagram,
  soloShow, inCountryFocus,
  "slug": slug.current,
  "year": edition->year,
  "current": edition->isCurrent == true,
  ${styled('countryFocusLabel', 'edition->countryFocus')},
  ${styled('bio')},
  ${styled('artistsText')},
  "images": images[] ${IMAGE},
  "artists": artists[]->{
    _id, name, countryCode, "slug": slug.current, portrait ${IMAGE}
  },
  "seo": ${SEO}
}`;

/** True while statically building: every page of a type is rendered, so fetch the type once. */
const building = () => import.meta.env.PROD && !isPreview();

/**
 * One exhibitor: the current edition's with this slug, or with `year`, that
 * year's. A build fetches every exhibitor once per language and picks from
 * that, rather than one request per page (216 records, three languages).
 */
export async function getExhibitor(lang: LocaleId, slug: string, year?: number) {
  const matches = (e: any) => e.slug === slug && (year ? e.year === year : e.current);
  if (building()) {
    const all = await run<any[]>(`*[_type == "exhibitor" && defined(slug.current)] ${EXHIBITOR_FULL}`, { lang });
    return all.find(matches) ?? null;
  }
  return run<any>(
    `*[_type == "exhibitor" && slug.current == $slug
        && (($year == null && edition->isCurrent == true) || edition->year == $year)][0] ${EXHIBITOR_FULL}`,
    { lang, slug, year: year ?? null },
  );
}

/* --------------------------------------------------------------- artists */

const ARTIST_CARD = `
  _id, name, birthYear, countryCode, website, instagram,
  ${styled('nationality')},
  ${styled('basedIn')},
  "slug": slug.current,
  portrait ${IMAGE},
  "isGuestOfHonour": count(*[_type == "edition" && guestOfHonour._ref == ^._id]) > 0,
  ${ARTIST_GALLERY}
`;

/**
 * The artists the galleries present, A-Z, for /artists.
 *
 * Request #32 (Tiphaine, 2026-09-30: "remove the art prize laureates from the
 * artists page"): the list is the galleries' artists, so an artist nobody
 * exhibits - an art prize laureate, a past guest of honour - is not in it. The
 * filter is here rather than in the page so the list and anything counting it
 * cannot disagree. It is one edition's list, the one /exhibitors opens on
 * (`LANDING_YEAR`), not `EXHIBITOR_SHOWN`: since previous editions went public
 * that means every year, and 2024's artists came back (Tiphaine, 2026-11-30).
 * `sortName` is the editor's own filing, as on galleries (same day).
 */
export function getArtists(lang: LocaleId) {
  return run<any[]>(
    `*[_type == "artist" && count(*[_type == "exhibitor" && references(^._id) && edition->year == ${LANDING_YEAR}]) > 0]
      | order(name asc){
      ${ARTIST_CARD},
      sortName,
      // That edition's exhibitors presenting the artist, with what the
      // list needs to pick the current edition's booth and solo-show badge
      // (docs/backend-requests.md #1) and to drive the galleries list's
      // filters - kind, country focus, and the id an award's winner is
      // matched on (#4).
      "exhibitors": *[_type == "exhibitor" && references(^._id) && edition->year == ${LANDING_YEAR}]{
        _id, name, "slug": slug.current, booth, soloShow, kind, inCountryFocus,
        "year": edition->year, "current": edition->isCurrent == true
      }
    }`,
    { lang },
  );
}

/*
 * There is no `getArtist`: artists have no page of their own since
 * 2026-09-22 (client feedback) - a name leads to the gallery presenting
 * the artist (`ARTIST_GALLERY`, `artistHref` in links.ts). The feature
 * page below is read for one artist only, the guest of honour.
 */
const ARTIST_FULL = `
  ${ARTIST_CARD},
  _type,
  ${styled('bio')},
  ${styled('intro')},
  ${styled('interview')},
  "sections": ${SECTIONS},
  "carousel": carousel[] ${IMAGE},
  "video": video ${VIDEO},
  "works": works[]{
    _key, title, year, dimensions,
    ${styled('materials')},
    image ${IMAGE}
  },
  "exhibitors": *[_type == "exhibitor" && references(^._id) && ${EXHIBITOR_SHOWN}] | order(edition->year desc){
    name, booth, "slug": slug.current, "year": edition->year, "current": edition->isCurrent == true
  },
  "seo": ${SEO}
`;

/**
 * The current edition's guest of honour with the full feature page, plus the
 * guests of previous editions for the archive strip.
 */
export function getGuestOfHonour(lang: LocaleId) {
  return run<any>(
    `{
      "edition": ${CURRENT_EDITION}{ year, ${styled('title')} },
      "artist": ${CURRENT_EDITION}.guestOfHonour->{ ${ARTIST_FULL} },
      "previous": *[_type == "edition" && isCurrent != true && defined(guestOfHonour)] | order(year desc){
        year,
        "artist": guestOfHonour->{ _id, name, countryCode, "slug": slug.current, portrait ${IMAGE} }
      }
    }`,
    { lang },
  );
}

/* -------------------------------------------------------------- art prize */

/** Laureates grouped by edition, newest first. */
export function getLaureates(lang: LocaleId) {
  return run<any[]>(
    `*[_type == "edition" && count(*[_type == "laureate" && references(^._id)]) > 0] | order(year desc){
      year, isCurrent,
      ${styled('title')},
      "laureates": *[_type == "laureate" && references(^._id)] | order(order asc){
        _id, order,
        ${styled('statement')},
        "images": images[] ${IMAGE},
        "artist": artist->{ ${ARTIST_CARD}, ${styled('bio')} }
      }
    }`,
    { lang },
  );
}

/** Awards grouped by edition, newest first. Both families; filter on `family`. */
export function getAwards(lang: LocaleId) {
  return run<any[]>(
    `*[_type == "award"] | order(edition->year desc, order asc){
      _id, family, order,
      ${styled('name')},
      "year": edition->year,
      ${styled('outcome')},
      ${styled('description')},
      ${styled('citation')},
      "partner": partner->{ _id, name, url, logo ${IMAGE} },
      "laureates": laureates[]->{ _id, name, "slug": slug.current, ${ARTIST_GALLERY} },
      "artist": laureates[0]->{ name, "slug": slug.current, ${ARTIST_GALLERY} },
      // The winning gallery with what the exhibitor awards page shows of it:
      // its city, its edition (for exhibitorPath) and its pictures, which
      // stand in when the award has no image of its own.
      // Read as a filter rather than a dereference so an award whose winner
      // belongs to an edition with its galleries off has no gallery here
      // either, instead of a link to a page the build does not write.
      "gallery": *[_id == ^.winnerExhibitor._ref && ${EXHIBITOR_SHOWN}][0]{
        _id, name, city, country, countryCode, "slug": slug.current,
        "year": edition->year, "current": edition->isCurrent == true,
        "images": images[] ${IMAGE}
      },
      image ${IMAGE},
      // The slideshow beside an award (#5): several photos; image stays as before.
      "images": images[] ${IMAGE}
    }`,
    { lang },
  );
}

/* ---------------------------------------------------------------- people */

/**
 * People in one group. Year-bound groups (jury, team) return the current
 * edition's entries unless `year` is given.
 */
export function getPeople(lang: LocaleId, group: string, year?: number) {
  return run<any[]>(
    `*[_type == "person" && $group in groups
        && ${personInYear(`coalesce($year, ${CURRENT_EDITION}.year)`)}]
      | order(order asc, name asc) ${PERSON}`,
    { lang, group, year: year ?? null },
  );
}

/* ------------------------------------------------------------------ news */

export function getNews(lang: LocaleId) {
  return run<any[]>(
    `*[_type == "newsItem" && publishedAt <= now()] | order(publishedAt desc) ${NEWS_CARD}`,
    { lang },
  );
}

export function getNewsSlugs() {
  return run<{ slug: string }[]>(
    `*[_type == "newsItem" && defined(slug.current)]{ "slug": slug.current }`,
  );
}

export function getNewsItem(lang: LocaleId, slug: string) {
  return run<any>(
    `*[_type == "newsItem" && slug.current == $slug][0]{
      _id, _type, publishedAt, category,
      "pdf": pdfs[$lang].asset->url,
      "slug": slug.current,
      ${styled('title')},
      ${styled('excerpt')},
      ${styled('body')},
      cover ${IMAGE},
      "seo": ${SEO}
    }`,
    { lang, slug },
  );
}

/* ----------------------------------------------------------------- pages */

const PAGE = `{
  _id, _type, section, order,
  ${styled('title')},
  // An editor's own pill label, in the page's language only (#6): with the
  // usual fallbacks an English title overrode the translated tabs.* label on
  // the French and Dutch pills. Absent, the pill reads STRINGS.
  "tabLabel": tabLabel[$lang],
  ${styled('intro')},
  // The second heading's lead on press & media → stories and press (#19).
  ${styled('intro2')},
  // Ceramic and the city: the trail's dates under its logo.
  "dates": ${localised('dates')},
  mapUrl,
  ${styled('body')},
  // The pills under the body, the page's own rather than a block (VIP hotel).
  "links": links[] ${LINK},
  "sections": ${SECTIONS},
  // The exhibitors platform's sidebar - the frame's narrow right column
  // (docs/exhibitors-platform.md). Null on every other page.
  "aside": aside[hidden != true]${SECTION_FIELDS},
  "images": images[] ${IMAGE},
  cover ${IMAGE},
  // The cover as a slideshow (#12); the single cover stays for pages with one.
  "heroImages": heroImages[] ${IMAGE},
  "slugs": { "en": slug.en.current, "fr": slug.fr.current, "nl": slug.nl.current },
  "seo": ${SEO}
}`;

/** Standalone pages only - hub tabs are rendered by their hub route. */
export function getPageSlugs() {
  return run<{ slugs: Record<string, string | undefined> }[]>(
    `*[_type == "page" && !defined(section)]{ "slugs": { "en": slug.en.current, "fr": slug.fr.current, "nl": slug.nl.current } }`,
  );
}

export function getPage(lang: LocaleId, slug: string) {
  return run<any>(
    `*[_type == "page" && (slug[$lang].current == $slug || slug.${DEFAULT_LOCALE}.current == $slug)][0] ${PAGE}`,
    { lang, slug },
  );
}

/** The tabs of one hub (about, art-prize, visit…), in order, with content. */
export function getHubPages(lang: LocaleId, section: string) {
  return run<any[]>(`*[_type == "page" && section == $section] | order(order asc) ${PAGE}`, {
    lang,
    section,
  });
}

/**
 * The main page behind a listing route (exhibitors, artists, news): its lead
 * paragraph, SEO and section stack wrap the list the route generates. One
 * page per section; the Studio's "Main pages" entry opens it. Null until an
 * editor has made one, and the page renders without it.
 */
/**
 * The exhibitors platform's page (docs/exhibitors-platform.md): section
 * "exhibitors", English slug "platform". Rendered only behind the gate, by
 * the Worker - but the dataset is public by design, so like the VIP tabs the
 * page must hold nothing secret; the gate protects the address, not the API.
 */
export function getPlatformPage(lang: LocaleId) {
  return run<any>(`*[_type == "page" && section == "exhibitors" && slug.en.current == "platform"][0] ${PAGE}`, {
    lang,
  });
}

export function getMainPage(lang: LocaleId, section: string) {
  // The main page carries the section as its English slug (mainPages.ts);
  // a section can also hold other pages - exhibitors/awards reads its intro
  // from one - so prefer the page whose slug says it is the main one.
  return run<any>(
    `coalesce(
      *[_type == "page" && section == $section && slug.en.current == $section][0] ${PAGE},
      *[_type == "page" && section == $section] | order(order asc)[0] ${PAGE}
    )`,
    { lang, section },
  );
}

/* ------------------------------------------------- programme / partners / press */

/**
 * The programme: the current edition's published events, and nothing else.
 * There used to be a fallback to the newest edition with events, but it
 * brought back an older year's programme whenever an editor unpublished the
 * current one's last event (Roy, 2026-09-28: what an editor unpublishes stays
 * off the site). With no events, the tab shows `programme.empty`.
 * Group by day and `section` in the page.
 */
export function getProgramme(lang: LocaleId) {
  return run<any[]>(
    `*[_type == "programmeEvent"
        && edition._ref == ${CURRENT_EDITION}._id
      ] | order(startsAt asc){
      _id, startsAt, endsAt, kind, section, venue, languages, "moderator": ${localisedOrPlain('moderator')}, invitationOnly,
      "slug": slug.current,
      ${styled('title')},
      ${styled('location')},
      ${styled('description')},
      ${styled('speakersText')},
      "speakers": speakers[]->{ _id, _type, name, "slug": slug.current, _type == "artist" => { ${ARTIST_GALLERY} } },
      // "everyday - 11:00 / 16:00" in place of the formatted time (#15).
      ${styled('whenText')},
      // Where a VIP event takes place (Félicie, 2026-12-02), and the venue
      // heading it is listed under (2026-12-03).
      ${styled('address')},
      ${styled('place')},
      image ${IMAGE},
      // Several pictures per event (#9) and the row's own pill (#14).
      "images": images[] ${IMAGE},
      "link": link ${LINK},
      // More pills after it: "book in English", "reserveer in het Nederlands"
      // (Félicie, 2026-12-08).
      "moreLinks": moreLinks[] ${LINK}
    }`,
    { lang },
  );
}

/**
 * The exhibition pass: the partner institutions' exhibitions a fair ticket
 * gets you into, for the programme hub's fourth tab (request #48, merged with
 * #36). The current edition's, in the editors' order then by institution.
 *
 * Its own type rather than `programmeEvent` - see `exhibition.ts` for why -
 * so `getProgramme` is untouched and the talks tab, the VIP programme and the
 * archives cannot accidentally list a museum show.
 */
export function getExhibitions(lang: LocaleId) {
  return run<any[]>(
    `*[_type == "exhibition" && edition._ref == ${CURRENT_EDITION}._id]
      | order(order asc, institution.${DEFAULT_LOCALE} asc){
      _id, _type, artist, city, startDate, endDate, order,
      ${styled('institution')},
      ${styled('exhibitionTitle')},
      ${styled('description')},
      "link": link ${LINK},
      "images": images[] ${IMAGE}
    }`,
    { lang },
  );
}

/**
 * Ceramic and the city (programme hub): the current edition's venues, in the
 * editors' order, each with its exhibitions. The municipality is not stored -
 * the page reads it off the postcode (src/lib/brusselsMunicipalities.ts).
 */
export function getCityVenues(lang: LocaleId) {
  return run<any[]>(
    `*[_type == "cityVenue" && edition._ref == ${CURRENT_EDITION}._id]
      | order(order asc, name asc){
      _id, _type, name, postcode, kind, order,
      "exhibitions": exhibitions[]{
        _key, address, artist, vernissageUrl, website,
        "title": ${localised('title')},
        "hours": ${localised('hours')},
        "description": ${localised('description')},
        "image": image ${IMAGE}
      }
    }`,
    { lang },
  );
}

/**
 * Every partner, ordered. Filter on `tier` in the page; food & drinks vendors
 * are the `food-drinks` tier. Partners scoped to editions only appear when
 * the current edition is among them.
 */
export function getPartners(lang: LocaleId) {
  return run<any[]>(
    `*[_type == "partner" && ${PARTNER_IS_LISTED}]
      | order(order asc, name asc) ${PARTNER}`,
    { lang },
  );
}

/**
 * The VIP hub's settings (Site settings → VIP): what the access page's
 * "not a VIP yet?" form needs, and the address VIPs write to. The gate
 * itself reads `gateOpen` on the Worker (src/server/vip.ts).
 */
export function getVipSettings(lang: LocaleId) {
  return run<any>(
    `*[_type == "siteSettings"][0]{
      "gateOpen": vip.gateOpen,
      "contact": coalesce(vip.contactEmail, contactEmail),
      "successMessage": ${localised('vip.successMessage')},
      "successSlugs": vip.successPage->{ "en": slug.en.current, "fr": slug.fr.current, "nl": slug.nl.current }
    }`,
    { lang },
  );
}

export function getPressClips() {
  return run<any[]>(
    `*[_type == "pressClip"] | order(publishedAt desc){
      _id, title, outlet, publishedAt, language, url,
      // The magazine's cover on the card (#20).
      cover ${IMAGE},
      "pdfUrl": pdf.asset->url
    }`,
  );
}

/**
 * Press & media → stories (#21): the interviews and the collectors' voices,
 * in the editor's order, newest first among equals. Each story is a card
 * that points somewhere - a news item, a page of this site, or the site
 * that hosts the series - through its `link`.
 */
export function getStories(lang: LocaleId) {
  return run<any[]>(
    `*[_type == "story"] | order(order asc, publishedAt desc){
      _id, kind, publishedAt, order,
      ${styled('title')},
      ${styled('role')},
      ${styled('text')},
      image ${IMAGE},
      // An interview with a slug has a page of its own; the card leads there
      // rather than through its link, which stays for the ones that live
      // elsewhere (an external magazine piece, the guest of honour's tab).
      "slug": coalesce(slug[$lang].current, slug.${DEFAULT_LOCALE}.current),
      "link": link ${LINK}
    }`,
    { lang },
  );
}

/**
 * One interview, on its own page under /stories (the frame of 2026-10-08,
 * `StoryInterview.astro`). The whole text is `body`, read by the roles an
 * editor already has in the Style dropdown - the component works out which
 * block is the pull quote, which are questions and which are answers, so
 * nothing here needs a field of its own.
 */
export function getStorySlugs() {
  return run<{ slugs: Record<string, string | undefined> }[]>(
    `*[_type == "story" && kind == "interview" && defined(slug.${DEFAULT_LOCALE}.current)]{
      "slugs": { "en": slug.en.current, "fr": slug.fr.current, "nl": slug.nl.current }
    }`,
  );
}

export function getStory(lang: LocaleId, slug: string) {
  return run<any>(
    `*[_type == "story" && kind == "interview" &&
       (slug[$lang].current == $slug || slug.${DEFAULT_LOCALE}.current == $slug)][0]{
      _id, _type, kind, publishedAt,
      ${styled('title')},
      ${styled('role')},
      "slugs": { "en": slug.en.current, "fr": slug.fr.current, "nl": slug.nl.current },
      // Figures an editor put in the text carry their caption parts too, so a
      // picture typed into the body is not silently dropped.
      "body": ${localised('body')}[]{ ..., _type == "figure" => ${IMAGE} },
      image ${IMAGE},
      "links": links[] ${LINK},
      "images": images[] ${IMAGE}
    }`,
    { lang, slug },
  );
}
