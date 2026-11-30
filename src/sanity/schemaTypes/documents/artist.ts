import { defineArrayMember, defineField, defineType } from 'sanity';
import { countryCodeField } from '../objects/country';
import { sectionsField, ARTICLE_SECTION_TYPES } from '../objects/pageBuilder';

/**
 * Anyone who makes work: artists shown at booths, art-prize laureates, and
 * the guest of honour. One document per person, reused across editions -
 * which edition they were laureate or guest of honour in is recorded on the
 * `laureate` document and the `edition` document respectively, not here.
 *
 * The "feature" group holds what the guest-of-honour page needs on top of a
 * plain profile: a lead paragraph, titled sections, a carousel and a video.
 */
export const artist = defineType({
  name: 'artist',
  title: 'Artist',
  type: 'document',
  groups: [
    { name: 'main', title: 'Profile', default: true },
    { name: 'feature', title: 'Feature page' },
    { name: 'meta', title: 'SEO' },
  ],
  fields: [
    defineField({
      name: 'name',
      title: 'Name',
      type: 'string',
      group: 'main',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      group: 'main',
      options: { source: 'name', maxLength: 96 },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'sortName',
      title: 'Sort as',
      type: 'string',
      group: 'main',
      description:
        'Only when the artists page files the name under the wrong letter. It uses the last word of the name; type the one to use instead: "Tokuda" files Tokuda Yasokichi III under T. The name itself is shown as it is.',
    }),
    defineField({ name: 'birthYear', title: 'Year of birth', type: 'number', group: 'main' }),
    // Kept for existing values, hidden: artist pages show Nationality, never the code.
    countryCodeField({ group: 'main', title: 'Nationality (code)', hidden: true }),
    defineField({
      name: 'nationality',
      title: 'Nationality',
      type: 'localeString',
      group: 'main',
      description: 'As displayed: "France", "Belgian"…',
    }),
    defineField({
      name: 'basedIn',
      title: 'Based in',
      type: 'localeString',
      group: 'main',
      description: 'City or country, e.g. "Norway", "Paris". Shown as "Based in …".',
    }),
    defineField({ name: 'bio', title: 'Biography', type: 'localeBlock', group: 'main' }),
    defineField({ name: 'portrait', title: 'Portrait', type: 'figure', group: 'main' }),
    defineField({
      name: 'works',
      title: 'Works',
      type: 'array',
      group: 'main',
      of: [defineArrayMember({ type: 'artwork' })],
      options: { layout: 'grid' },
    }),
    defineField({ name: 'website', title: 'Website', type: 'url', group: 'main' }),
    defineField({
      name: 'instagram',
      title: 'Instagram handle',
      type: 'string',
      group: 'main',
      description: 'Without the @',
    }),
    defineField({
      // A duo is one record ("Nitsa Meletopoulos & Victor Alarçon"), so one
      // Instagram; "is there a way to put 2 different links that each leads
      // to their personal instagram" - Tiphaine, 2026-11-17.
      name: 'members',
      title: 'Duo / collective members',
      type: 'array',
      group: 'main',
      description:
        "Only for a duo or collective: each member with their own Instagram. When filled, the previous editions' laureates list shows each name with its own link instead of the one above.",
      of: [
        defineArrayMember({
          type: 'object',
          name: 'member',
          fields: [
            defineField({ name: 'name', title: 'Name', type: 'string', validation: (r) => r.required() }),
            defineField({ name: 'instagram', title: 'Instagram handle', type: 'string', description: 'Without the @' }),
          ],
          preview: { select: { title: 'name', subtitle: 'instagram' } },
        }),
      ],
    }),
    defineField({
      name: 'gallery',
      title: 'Represented by',
      type: 'string',
      group: 'main',
      description: 'Free text, e.g. "Galerie Lelong, Paris".',
      // Was "shown by" on the artist's page; no page reads it since the
      // artist pages went (client, 2026-09-22). Hidden, the values stay.
      hidden: true,
    }),

    /* --- feature page ------------------------------------------------------ */
    defineField({
      name: 'intro',
      title: 'Lead paragraph',
      type: 'localeBlock',
      group: 'feature',
      description: 'The large opening text next to the portrait.',
    }),
    sectionsField({
      group: 'feature',
      types: ARTICLE_SECTION_TYPES,
      description: 'e.g. "biography", "sculptural practice", a slideshow, the film. Each block gets a heading and a rule.',
    }),
    defineField({
      name: 'carousel',
      title: 'Image carousel',
      type: 'array',
      group: 'feature',
      of: [defineArrayMember({ type: 'figure' })],
      options: { layout: 'grid' },
    }),
    defineField({ name: 'video', title: 'Video', type: 'video', group: 'feature' }),
    defineField({
      name: 'interview',
      title: 'Interview',
      type: 'localeBlock',
      group: 'feature',
      description: 'The "interview" tab on the guest-of-honour page.',
    }),
    defineField({ name: 'seo', title: 'SEO', type: 'seo', group: 'meta' }),
  ],
  orderings: [{ title: 'Name', name: 'nameAsc', by: [{ field: 'name', direction: 'asc' }] }],
  preview: {
    select: {
      title: 'name',
      country: 'countryCode',
      year: 'birthYear',
      media: 'portrait',
    },
    prepare: ({ title, country, year, media }) => ({
      title,
      subtitle: [year ? `°${year}` : null, country].filter(Boolean).join(' · '),
      media,
    }),
  },
});
