import { defineArrayMember, defineField, defineType } from 'sanity';
import { CITY_VENUE_KINDS } from '../../../lib/brusselsMunicipalities';

/**
 * One venue of **ceramic and the city**, the fair's off-programme trail through
 * Brussels galleries, art centres and artist-run spaces (Léonie's Figma frames
 * of 2026-12-18, "programme — ceramic and the city — CLOSED / OPEN").
 *
 * The programme hub's "ceramic and the city" tab lists these as the frame's
 * accordion: the venue's name with its postcode in superscript, an arrow, and,
 * opened, one block per exhibition - the address, artist and title, the
 * opening hours in bold capitals, an optional "sign up for the vernissage"
 * button, the "website" button, a picture and the text.
 *
 * **A venue has a list of exhibitions, not one.** Spazio Nobile shows two (its
 * Studiolo and its gallery, across the street), each with its own address,
 * hours, picture and website; Léonie's comment asks for that on that venue
 * only, so every other venue simply has one.
 *
 * **Its own type, not an `exhibition`.** Those are the exhibition pass's
 * months-long shows at partner institutions, listed under another tab; this
 * trail runs the week of the fair, and its venues are filtered by
 * municipality and kind. Kept apart so neither tab has to filter the other
 * out. Decided by Kamindu, 2026-12-19.
 */
export const cityVenue = defineType({
  name: 'cityVenue',
  title: 'Venue (ceramic and the city)',
  type: 'document',
  fields: [
    defineField({
      name: 'name',
      title: 'Venue',
      type: 'string',
      description: 'As the row reads it: "Galerie La Patinoire Royale Bach". A name, so the same in every language.',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'postcode',
      title: 'Postcode',
      type: 'string',
      description:
        'The small number after the name, "1060". It also files the venue under its municipality for the "search by municipality" menu (Saint-Gilles for 1060).',
      validation: (rule) => rule.required().regex(/^\d{4}$/, { name: 'four digits' }),
    }),
    defineField({
      name: 'kind',
      title: 'Kind',
      type: 'string',
      description: 'Which filter pill finds it: galleries, institutions or artist-run spaces.',
      options: { list: CITY_VENUE_KINDS.map(({ value, title }) => ({ value, title })), layout: 'radio' },
    }),
    defineField({
      name: 'edition',
      title: 'Edition',
      type: 'reference',
      to: [{ type: 'edition' }],
      description: 'Which fair this trail belongs to. The tab shows the current edition’s venues.',
      // A new venue starts on the current edition, so it lands in the
      // "this year" list it was created from rather than in no list at all.
      initialValue: async (_params: unknown, { getClient }: any) => {
        const id = await getClient({ apiVersion: '2024-01-01' }).fetch(
          `*[_type == "edition" && isCurrent == true] | order(year desc)[0]._id`,
        );
        return id ? { _type: 'reference', _ref: id } : undefined;
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'exhibitions',
      title: 'Exhibitions',
      type: 'array',
      description: 'What opens under the venue’s name. Almost always one; add a second when the venue shows two (Spazio Nobile).',
      of: [
        defineArrayMember({
          name: 'cityExhibition',
          title: 'Exhibition',
          type: 'object',
          fields: [
            defineField({
              name: 'address',
              title: 'Address',
              type: 'string',
              description:
                'The small line on top: "23 rue Wiertz — Ixelles". With two exhibitions, name the space first: "STUDIOLO — 169 rue Franz Merjay, Saint-Gilles".',
            }),
            defineField({
              name: 'artist',
              title: 'Artist(s)',
              type: 'string',
              description: 'Optional: "Yoshimi Futamura". A group show can leave it empty and use the title alone.',
            }),
            defineField({ name: 'title', title: 'Exhibition title', type: 'localeString' }),
            defineField({
              name: 'hours',
              title: 'Opening hours',
              type: 'localeText',
              rows: 3,
              description:
                'One line each, printed in bold capitals: "Vernissage tue. 18—21:00" then "Thu. → sun. 11—19:00".',
            }),
            defineField({
              name: 'vernissageUrl',
              title: 'Vernissage sign-up link',
              type: 'url',
              description: 'Optional. Filled in, the grey "sign up for the vernissage →" button appears; empty, there is none.',
              validation: (rule) => rule.uri({ scheme: ['http', 'https'] }),
            }),
            defineField({
              name: 'website',
              title: 'Website',
              type: 'url',
              description: 'The "website ↗" button, always shown. The venue’s page for this show, or its home page.',
              validation: (rule) => rule.uri({ scheme: ['http', 'https'] }),
            }),
            defineField({ name: 'image', title: 'Picture', type: 'figure' }),
            defineField({
              name: 'description',
              title: 'Text',
              type: 'localeText',
              rows: 8,
              description: 'Leave an empty line between paragraphs.',
            }),
          ],
          preview: {
            select: { artist: 'artist', title: 'title.en', address: 'address', media: 'image' },
            prepare: ({ artist, title, address, media }) => ({
              title: [artist, title].filter(Boolean).join(' — ') || '(exhibition)',
              subtitle: address,
              media,
            }),
          },
        }),
      ],
    }),
    defineField({
      name: 'order',
      title: 'Order',
      type: 'number',
      initialValue: 100,
      description:
        'Low numbers first. The list reads across, two venues a row: 1 and 2 are the first row, left and right. Ties fall back to the name.',
    }),
  ],
  orderings: [{ title: 'Order', name: 'orderAsc', by: [{ field: 'order', direction: 'asc' }] }],
  preview: {
    select: { name: 'name', postcode: 'postcode', kind: 'kind', year: 'edition.year', media: 'exhibitions.0.image' },
    prepare: ({ name, postcode, kind, year, media }) => ({
      title: name ?? '(unnamed venue)',
      subtitle: [year, postcode, CITY_VENUE_KINDS.find((k) => k.value === kind)?.title].filter(Boolean).join(' · '),
      media,
    }),
  },
});
