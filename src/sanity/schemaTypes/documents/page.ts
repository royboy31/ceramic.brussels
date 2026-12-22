import { defineArrayMember, defineField, defineType } from 'sanity';
import { PAGE_SECTIONS } from '../objects/routes';
import { sectionsField } from '../objects/pageBuilder';
import { SettingsPointer } from '../../components/SettingsPointer';
import { pageHides } from '../../pageKinds';

/**
 * Editorial pages. Three roles:
 *
 * - A tab inside a hub. The design gives every hub (about, art prize,
 *   programme, visitors info, partners) a row of pill tabs under its title:
 *   "the fair / advisory board / team / press / images". The tabs themselves
 *   are fixed in code (src/lib/hubs.ts); a page whose `section` and English
 *   slug name one of them carries that tab's text.
 * - The main page of a listing (exhibitors, artists, news, contact): its lead,
 *   blocks and SEO wrap the list the route generates.
 * - A standalone page (no `section`): gallery applications, legal pages.
 *
 * Each route reads a different part of the document, so every field below is
 * hidden on the pages that do not read it - see ../../pageKinds.ts. Hub and
 * slug are read-only once set: they are what ties a document to its URL.
 *
 * Slugs are per-locale so French and Dutch get real translated URLs rather
 * than the half-translated mix the current site carries.
 */
export const page = defineType({
  name: 'page',
  title: 'Page',
  type: 'document',
  groups: [
    { name: 'main', title: 'Content', default: true },
    { name: 'placement', title: 'Placement' },
    { name: 'meta', title: 'SEO' },
  ],
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'localeString',
      group: 'main',
      description:
        'The page’s name in the Studio and the browser tab. On a hub tab it is also the pill label when Tab label is empty; on a standalone page it is the heading.',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Slugs',
      type: 'localeSlug',
      group: 'placement',
      description: 'The URL segment in each language, without slashes.',
      hidden: pageHides('slug'),
    }),
    defineField({
      name: 'section',
      title: 'Hub',
      type: 'string',
      group: 'placement',
      options: { list: [...PAGE_SECTIONS] },
      description: 'The part of the site this page belongs to. Set when the page is made; it cannot be moved.',
      hidden: pageHides('section'),
      readOnly: ({ document }) => !!document?.section,
    }),
    defineField({
      name: 'tabLabel',
      title: 'Tab label',
      type: 'localeString',
      group: 'placement',
      description: 'Text on the pill tab. Falls back to the title.',
      hidden: pageHides('tabLabel'),
    }),
    defineField({
      name: 'order',
      title: 'Order',
      type: 'number',
      group: 'placement',
      initialValue: 100,
      description: 'Position in the menu when the menu has no items of its own. Lower comes first.',
      hidden: pageHides('order'),
    }),
    defineField({
      name: 'navLabel',
      title: 'Navigation label',
      type: 'localeString',
      group: 'placement',
      description: 'Shown in the fallback menu, used only while Navigation has no items. Leave empty to keep it out.',
      hidden: pageHides('navLabel'),
    }),
    defineField({
      name: 'intro',
      title: 'Lead paragraph',
      type: 'localeText',
      group: 'main',
      description: 'The large text at the top of the page.',
      hidden: pageHides('intro'),
    }),
    // Press & media → stories and press have two headings, each with a lead
    // (request #19): the first is `intro`, this is the second's.
    defineField({
      name: 'intro2',
      title: 'Second lead paragraph',
      type: 'localeText',
      group: 'main',
      description: 'Stories: the text under "collectors’ voices". Press: the text under "press room". The lead paragraph above is the first heading’s.',
      hidden: pageHides('intro2'),
    }),
    // Ceramic and the city (programme hub, Léonie's frame of 2026-12-18): the
    // trail's own dates under its logo, at the right of the lead. The trail
    // runs longer than the fair (18-24 January against 20-24), so they are
    // not the edition's.
    defineField({
      name: 'dates',
      title: 'Dates',
      type: 'localeString',
      group: 'main',
      description: 'Under the "ceramic and the city" logo: "18—24 January 2027".',
      hidden: pageHides('dates'),
    }),
    defineField({
      name: 'mapUrl',
      title: 'Map link',
      type: 'url',
      group: 'main',
      description:
        'The Google map behind the "discover the interactive map" button beside "venues". It opens in a new tab. Empty, there is no button.',
      validation: (rule) => rule.uri({ scheme: ['http', 'https'] }),
      hidden: pageHides('mapUrl'),
    }),
    defineField({
      name: 'cover',
      title: 'Cover image',
      type: 'figure',
      group: 'main',
      description: 'The large picture at the top of the page.',
      hidden: pageHides('cover'),
    }),
    // The design turns that one picture into a slideshow on about -> ceramic
    // brussels (request #12). `images` was already spoken for - it is the
    // closing strip at the foot of the page - so the hero gets its own array,
    // and the single `cover` above stays readable for every page that has one.
    defineField({
      name: 'heroImages',
      title: 'Cover slideshow',
      type: 'array',
      of: [defineArrayMember({ type: 'figure' })],
      options: { layout: 'grid' },
      group: 'main',
      description: 'Several pictures at the top of the page, each with its caption. Replaces the cover image above.',
      hidden: pageHides('heroImages'),
    }),
    sectionsField({ group: 'main', hidden: pageHides('sections') }),
    // The exhibitors platform's sidebar: the frame's narrow right column,
    // rendered beside Sections (src/server/routes/exhibitors-platform.astro).
    // pageKinds shows it on that one page.
    sectionsField({
      name: 'aside',
      title: 'Sidebar',
      group: 'main',
      hidden: pageHides('aside'),
      description:
        'The narrow right column beside the sections - forms, kit, links, contact. A spacer here means "continue below the full-width image band", which is what puts the transport partner beside the hotel.',
    }),
    defineField({
      name: 'body',
      title: 'Body',
      type: 'localeBlock',
      group: 'main',
      description: 'Plain rich text, after the blocks.',
      hidden: pageHides('body'),
    }),
    // Under the body, where the page's own pills belong: the VIP hotel tab
    // ends its column in "discover The Hoxton ↗". A links *block* would sit
    // in the stack above the text and render at the foot of the page, which
    // is neither where the editor looks nor where the design puts it.
    defineField({
      name: 'links',
      title: 'Buttons',
      type: 'array',
      group: 'main',
      of: [defineArrayMember({ type: 'link' })],
      description: 'The pills under the text.',
      hidden: pageHides('links'),
    }),
    // Not everything a page prints is on the page. The VIP hotel tab's
    // "special rate" panel is on Site settings, because Visitors info prints
    // the same hotel deal and the two must not drift - so the page says so,
    // and links there, rather than leaving an editor to hunt for it.
    defineField({
      name: 'settingsPointer',
      title: ' ',
      type: 'string',
      group: 'main',
      readOnly: true,
      hidden: pageHides('settingsPointer'),
      components: {
        input: () =>
          SettingsPointer({
            href: '/studio/#/structure/visit;visit-settings',
            title: 'Open Site settings → Venue & access → Hotel deal',
            note: 'The "special rate" panel on this page - the rate line, the rate paragraph and the booking link - is edited in Site settings, because Visitors info shows the same hotel deal.',
          }),
      },
    }),
    defineField({
      name: 'images',
      title: 'Closing images',
      type: 'array',
      group: 'main',
      of: [defineArrayMember({ type: 'figure' })],
      options: { layout: 'grid' },
      description: 'The row of photos at the bottom of the page.',
      hidden: pageHides('images'),
    }),
    defineField({ name: 'seo', title: 'SEO', type: 'seo', group: 'meta', hidden: pageHides('seo') }),
  ],
  orderings: [{ title: 'Order', name: 'orderAsc', by: [{ field: 'order', direction: 'asc' }] }],
  preview: {
    select: {
      title: 'title.en',
      section: 'section',
      slugEn: 'slug.en.current',
      slugFr: 'slug.fr.current',
      slugNl: 'slug.nl.current',
      introEn: 'intro.en',
      introFr: 'intro.fr',
      introNl: 'intro.nl',
      media: 'cover',
    },
    prepare: ({ title, section, slugEn, slugFr, slugNl, introEn, introFr, introNl, media }) => {
      // Surface translation gaps in the list, so an editor sees what still needs
      // doing without opening every page.
      const done = [
        slugEn && introEn ? 'EN' : null,
        slugFr && introFr ? 'FR' : null,
        slugNl && introNl ? 'NL' : null,
      ].filter(Boolean);
      const missing = ['EN', 'FR', 'NL'].filter((l) => !done.includes(l));

      return {
        title: title ?? '(untitled)',
        subtitle: [
          section ? `${section} tab` : slugEn ? `/en/${slugEn}` : 'no slug',
          missing.length ? `missing ${missing.join(', ')}` : 'all languages',
        ].join('  ·  '),
        media,
      };
    },
  },
});
