import { defineArrayMember, defineField, defineType } from 'sanity';
import { EVENT_KINDS, EVENT_VENUES, PROGRAMME_SECTIONS } from '../../../lib/options';

/**
 * One entry in the programme: a talk, a roundtable, the award ceremony, a
 * preview. The talks tab groups them by day; `section` decides which
 * programme tab they belong to.
 */
/** Re-exported so the schemas stay the obvious place to look for them. */
export { EVENT_KINDS, PROGRAMME_SECTIONS } from '../../../lib/options';

export const programmeEvent = defineType({
  name: 'programmeEvent',
  title: 'Programme event',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'localeString',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      options: { source: 'title.en', maxLength: 96 },
    }),
    defineField({
      name: 'edition',
      title: 'Edition',
      type: 'reference',
      to: [{ type: 'edition' }],
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'section',
      title: 'Programme tab',
      type: 'string',
      options: { list: [...PROGRAMME_SECTIONS], layout: 'radio' },
      initialValue: 'talks',
      description:
        'The tab that lists it, for the current edition. "VIP programme" is the VIP hub’s locked tab, shown to visitors with a code. "Awards" is the programme’s award ceremony tab, which shows a day’s events as one block.',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'venue',
      title: 'On-site or off-site',
      type: 'string',
      options: { list: [...EVENT_VENUES], layout: 'radio' },
      initialValue: 'off-site',
      description: 'No longer shown: the VIP programme is one list by day.',
      // Félicie, 2026-12-02: the VIP programme lost its on-site / off-site
      // headings and is one list by day, so nothing reads this any more.
      // Hidden, not removed: the events keep the value they were given.
      hidden: true,
    }),
    defineField({
      name: 'startsAt',
      title: 'Starts',
      type: 'datetime',
      validation: (rule) => rule.required(),
    }),
    // An event that repeats has no one date to print: the VIP frames date the
    // discovery tours "everyday - 11:00 / 16:00" and the lounge aperitivos
    // "everyday - 17:30 -> 19:00". Written once here, it stands in for the
    // formatted time wherever the page would print it (request #15). A
    // recurrence model would carry more than these two blocks ever need.
    defineField({
      name: 'whenText',
      title: 'When (free text)',
      type: 'localeString',
      description:
        'Shown instead of the time when the event repeats: "everyday — 11:00 / 16:00". Leave empty for a normal, dated event.',
    }),
    // The museum or venue a VIP event belongs to (Félicie, 2026-12-03): the
    // VIP programme sets each day out under a big ruled heading and, inside
    // it, one heading per venue in the order of its first event. Events
    // without one come first, under no venue heading.
    defineField({
      name: 'place',
      title: 'Venue',
      type: 'localeString',
      description:
        'The museum or venue, as the heading the event is listed under on the VIP programme: "MAD Brussels", "Tour & Taxis". Events of one day with the same venue are listed together.',
      hidden: ({ document }) => document?.section !== 'vip',
    }),
    // Where a VIP event takes place (Félicie, 2026-12-02): printed under its
    // time on the VIP programme, which is one list by day and no longer says
    // on-site or off-site. Localised because a city reads Brussels /
    // Bruxelles / Brussel; the English is enough, it falls back.
    defineField({
      name: 'address',
      title: 'Address',
      type: 'localeText',
      description: 'Where the event takes place, as it should read: "MAD Brussels, Place du Nouveau Marché aux Grains 10, 1000 Brussels". A new line stays a new line.',
      hidden: ({ document }) => document?.section !== 'vip',
    }),
    // Ends, location, moderator, description and "upon invitation" are kept for
    // the imported data but hidden: the design's programme row has no place for
    // them, so nothing an editor typed there would ever reach the site.
    defineField({ name: 'endsAt', title: 'Ends', type: 'datetime', hidden: true }),
    defineField({
      name: 'kind',
      title: 'Type',
      type: 'string',
      options: { list: [...EVENT_KINDS] },
      initialValue: 'talk',
    }),
    defineField({
      name: 'languages',
      title: 'Languages',
      type: 'array',
      of: [defineArrayMember({ type: 'string' })],
      options: {
        list: [
          { title: 'English', value: 'EN' },
          { title: 'Français', value: 'FR' },
          { title: 'Nederlands', value: 'NL' },
          { title: 'Español', value: 'ES' },
        ],
        layout: 'grid',
      },
      description: 'Languages the event is held in.',
    }),
    // The award ceremony tab draws it as the hall chip ("HALL C"); hidden
    // elsewhere, where the programme row has no place for it.
    defineField({
      name: 'location',
      title: 'Location',
      type: 'localeString',
      description: 'The hall, e.g. "Hall C". Shown on the award ceremony tab.',
      hidden: ({ document }) => document?.section !== 'awards',
    }),
    defineField({
      name: 'speakers',
      title: 'Speakers',
      type: 'array',
      of: [defineArrayMember({ type: 'reference', to: [{ type: 'artist' }, { type: 'person' }] })],
      description: 'Speakers who have a document. Free text below covers everyone else.',
    }),
    defineField({
      name: 'speakersText',
      title: 'Speakers (free text)',
      type: 'localeText',
      description:
        'As displayed: "with Christine Germain-Donnat (French Ministry of Culture), Bertrand Mazeirat (Musée Ariana, CH)…"',
    }),
    // Shown again (BACKEND-REQUEST #37): the previous editions' focus tab
    // prints SPEAKERS and MODERATOR under each talk, as the frame draws it;
    // since 2026-12-03 (Félicie) the talks tab prints it too.
    defineField({
      name: 'moderator',
      title: 'Moderator',
      // Localised since 2026-12-07 (Félicie: "does not allow translation");
      // scripts/moderator-localise.mjs moved the old strings into `en`.
      type: 'localeString',
      description:
        'Shown under the speakers, on the talks tab and on a previous edition\'s country focus tab. Write it as it should read on the talks tab: "Moderated by Pierre Naquin, …"; a name alone gets "moderated by" in front.',
    }),
    // Shown for VIP events, whose row in the design carries a paragraph, and
    // for country focus talks, which print it on a previous edition's focus
    // tab ("where is it on the cms that I can add/change the description of
    // the talk?", Tiphaine, 2026-11-17). Hidden elsewhere, where the
    // programme row has no place for it.
    defineField({
      name: 'description',
      title: 'Description',
      type: 'localeBlock',
      hidden: ({ document }) => document?.section !== 'vip' && document?.section !== 'focus',
    }),
    defineField({
      name: 'image',
      title: 'Image',
      type: 'figure',
      description: 'One picture, as before. The slideshow below wins when it has any.',
    }),
    // The same shape as `award.images` (request #5): the accordion rows of the
    // talks tab and the VIP programme draw their pictures through the shared
    // Slideshow, which shows one slide without its counter (request #9).
    defineField({
      name: 'images',
      title: 'Slideshow',
      type: 'array',
      of: [defineArrayMember({ type: 'figure' })],
      options: { layout: 'grid' },
      description: 'Several pictures for this event, each with its caption. Replaces the single image above.',
    }),
    // "book your visit ↗", "discover Puilaetco →": the label and the target
    // both change per event, so neither can be a fixed string in the page
    // (request #14). The shared `link` object gives the editor the choice of a
    // page of this site, a document or an external address, and the arrow
    // follows from it.
    defineField({
      name: 'link',
      title: 'Link',
      type: 'link',
      description: 'The pill that ends the row: "book your visit", "discover Puilaetco". Left empty, no pill is drawn.',
    }),
    // Félicie, 2026-12-08: a discovery tour books in English and in Dutch.
    defineField({
      name: 'moreLinks',
      title: 'More links',
      type: 'array',
      of: [defineArrayMember({ type: 'link' })],
      description: 'Extra pills after the Link, in this order. Shown on the VIP programme.',
      hidden: ({ document }) => document?.section !== 'vip',
    }),
    defineField({
      name: 'invitationOnly',
      title: 'Upon invitation',
      type: 'boolean',
      initialValue: false,
      hidden: true,
    }),
  ],
  orderings: [
    { title: 'Start time', name: 'startsAsc', by: [{ field: 'startsAt', direction: 'asc' }] },
  ],
  preview: {
    select: { title: 'title.en', startsAt: 'startsAt', kind: 'kind', section: 'section', media: 'image' },
    prepare: ({ title, startsAt, kind, section, media }) => ({
      title: title ?? '(untitled)',
      subtitle: [startsAt ? startsAt.slice(0, 16).replace('T', ' ') : null, kind, section]
        .filter(Boolean)
        .join(' · '),
      media,
    }),
  },
});
