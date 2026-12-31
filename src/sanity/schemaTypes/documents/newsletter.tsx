import { defineArrayMember, defineField, defineType } from 'sanity';
import { EnvelopeIcon } from '@sanity/icons/Envelope';
import { HighlightIcon, HighlightDecorator } from '../../components/richTextMarks';
import { THEME_OPTIONS, TEXT_COLOURS } from '../../../newsletter/themes';

/**
 * Newsletters (Roy, 2026-11-25: "start working on newsletter cms in Sanity").
 *
 * One document is one campaign in one language: its theme (the four looks
 * Lilanga built from Félicie's Mailchimp campaigns), its subject and preview
 * text, and a stack of sections. The Studio shows it as the email will look,
 * at desktop and phone width, and sends it through Mailchimp from the same
 * pane (src/sanity/components/NewsletterPane.tsx →
 * src/server/routes/newsletter-mailchimp.ts). src/newsletter/render.ts turns
 * it into the HTML; nothing here is read by the website.
 *
 * The styling controls are fixed choices (yellow background, yellow
 * underline, a few named colours, a few sizes), never free values, so a
 * newsletter cannot drift off the design. Like everything in this dataset a
 * saved newsletter is readable through the public API before it is sent.
 */

/* ----------------------------------------------------------- rich text */

const YellowUnderlineIcon = () => (
  <span style={{ textDecoration: 'underline', textDecorationColor: '#ffee00', textDecorationThickness: 3, fontWeight: 700 }}>U</span>
);
const YellowUnderline = (props: { children?: React.ReactNode }) => (
  <span style={{ textDecoration: 'underline', textDecorationColor: '#ffee00', textDecorationThickness: 3, textUnderlineOffset: 3 }}>{props.children}</span>
);

export const nlRichText = defineType({
  name: 'nlRichText',
  title: 'Text',
  type: 'array',
  of: [
    defineArrayMember({
      type: 'block',
      styles: [
        { title: 'Normal', value: 'normal' },
        { title: 'Large', value: 'big' },
        { title: 'Small', value: 'small' },
        { title: 'Italic paragraph', value: 'italic' },
        { title: 'Drop capital (large first letter)', value: 'dropcap' },
      ],
      lists: [{ title: 'Bullets', value: 'bullet' }],
      marks: {
        decorators: [
          { title: 'Bold', value: 'strong' },
          { title: 'Italic', value: 'em' },
          { title: 'Yellow background', value: 'highlight', icon: HighlightIcon, component: HighlightDecorator },
          { title: 'Yellow underline', value: 'yellowUnderline', icon: YellowUnderlineIcon, component: YellowUnderline },
        ],
        annotations: [
          {
            name: 'link',
            title: 'Link',
            type: 'object',
            fields: [
              defineField({
                name: 'href',
                title: 'Address',
                type: 'url',
                validation: (rule) => rule.uri({ scheme: ['http', 'https', 'mailto'] }),
              }),
            ],
          },
          {
            name: 'textColour',
            title: 'Text colour',
            type: 'object',
            fields: [
              defineField({
                name: 'colour',
                title: 'Colour',
                type: 'string',
                options: { list: Object.entries(TEXT_COLOURS).map(([value, c]) => ({ value, title: c.title })), layout: 'radio' },
              }),
            ],
          },
          {
            name: 'textSize',
            title: 'Text size',
            type: 'object',
            fields: [
              defineField({
                name: 'size',
                title: 'Size',
                type: 'number',
                options: {
                  list: [
                    { title: 'Small (12)', value: 12 },
                    { title: 'Medium (18)', value: 18 },
                    { title: 'Large (24)', value: 24 },
                    { title: 'Very large (32)', value: 32 },
                    { title: 'Huge (40)', value: 40 },
                  ],
                  layout: 'radio',
                },
              }),
            ],
          },
        ],
      },
    }),
  ],
});

/* --------------------------------------------------------------- images */

/**
 * Newsletter images are plain Sanity images with alt text, not the site's
 * `figure`: an email has no caption line, and every field a type carries is
 * an attribute in the dataset, which the free plan caps at 2,000 (we were at
 * 1,938 on 2026-11-27). Only the top photo keeps a focus point, because it is
 * the one image cut to a fixed frame whatever its shape.
 */
const altField = defineField({
  name: 'alt',
  title: 'Alt text',
  type: 'string',
  description: 'What a reader sees with images off, and what a screen reader says.',
});

const picture = (name: string, title: string, o: { hotspot?: boolean; credit?: boolean; description?: string } = {}) =>
  defineField({
    name,
    title,
    type: 'image',
    description: o.description,
    options: { hotspot: !!o.hotspot },
    fields: [altField, ...(o.credit ? [defineField({ name: 'credit', title: 'Credit', type: 'string', description: 'A small line under the picture: "© photographer".' })] : [])],
  });

/* ------------------------------------------------------- column items */

/**
 * Félicie, 2026-12-15 (her ticketing newsletter, through Roy): she wants to
 * set sizes, weights, alignment, spacing, button shapes and widths herself.
 * So every item has a collapsed "Style" group of exact values. All of them
 * are optional: left empty, an item looks exactly as the template drew it
 * before, so no newsletter already written changes.
 */
const STYLE_SET = [{ name: 'style', title: 'Style', options: { collapsible: true, collapsed: true } }];
const st = (f: any) => ({ ...f, fieldset: 'style' });
const ALIGNS = [
  { title: 'Left', value: 'left' },
  { title: 'Centre', value: 'center' },
  { title: 'Right', value: 'right' },
];
const alignStyle = (description = 'Empty follows the row (its Style tab).') =>
  st(defineField({ name: 'align', title: 'Alignment', type: 'string', description, options: { list: ALIGNS, layout: 'radio', direction: 'horizontal' } }));
const sizeStyle = (name: string, title: string, min: number, max: number, description: string) =>
  st(defineField({ name, title, type: 'number', description, validation: (rule) => rule.min(min).max(max) }));
const WEIGHTS = [
  { title: 'Regular', value: 400 },
  { title: 'Medium', value: 500 },
  { title: 'Semibold', value: 600 },
  { title: 'Black', value: 900 },
];
const weightStyle = (description: string, name = 'weight', title = 'Weight') =>
  st(defineField({ name, title, type: 'number', description, options: { list: WEIGHTS, layout: 'radio', direction: 'horizontal' } }));
const lineHeightStyle = (description = '100 is tight, 140 normal, 180 airy. Empty keeps the template’s.') =>
  st(defineField({ name: 'lineHeight', title: 'Line spacing (%)', type: 'number', description, validation: (rule) => rule.min(90).max(250) }));
const SPACINGS = [
  { title: 'Compact', value: 'compact' },
  { title: 'Normal', value: '' },
  { title: 'Airy', value: 'airy' },
];
const spacingStyle = (description: string) =>
  st(defineField({ name: 'spacing', title: 'Space between lines', type: 'string', description, options: { list: SPACINGS, layout: 'radio', direction: 'horizontal' } }));

/** The gap to the next item: "l'interligne entre tout ça" (her exhibition pass). */
const belowField = defineField({
  name: 'below',
  title: 'Space below (px)',
  type: 'number',
  description: 'The gap before the next item, 0 to 80. Empty keeps the template’s.',
  validation: (rule) => rule.min(0).max(80),
});
const belowStyle = () => st(belowField);

const plain = (name: string, title: string, field: { title: string; rows?: number; description?: string }, extra: any[] = []) =>
  defineType({
    name,
    title,
    type: 'object',
    fieldsets: STYLE_SET,
    fields: [
      defineField({ name: 'text', title: field.title, type: field.rows ? 'text' : 'string', rows: field.rows, description: field.description }),
      ...extra,
    ],
    preview: { select: { title: 'text' }, prepare: ({ title }: { title?: string }) => ({ title: title || '(empty)', subtitle: title ? field.title : undefined }) },
  } as any);

const accent = defineField({ name: 'accent', title: 'In the second colour (ochre)', type: 'boolean', initialValue: false });

export const nlLabel = plain('nlLabel', 'Label bar', { title: 'Label', description: 'The bar over a column: "your exclusive VIP access", "agenda"…' }, [
  accent,
  sizeStyle('size', 'Text size (px)', 9, 48, 'Empty keeps the template’s (22 in most).'),
  st(defineField({
    name: 'fit',
    title: 'Width',
    type: 'string',
    options: { list: [{ title: 'Whole column', value: '' }, { title: 'As wide as its words', value: 'fit' }], layout: 'radio', direction: 'horizontal' },
  })),
  weightStyle('Empty is medium.'),
  alignStyle('Where the words (or a short bar) sit. Empty follows the row.'),
  belowStyle(),
]);
export const nlSubtitle = defineType({
  name: 'nlSubtitle',
  title: 'Subtitle',
  type: 'object',
  fieldsets: STYLE_SET,
  fields: [
    defineField({ name: 'text', title: 'Subtitle', type: 'string' }),
    defineField({ name: 'upright', title: 'Upright capitals instead of italic', type: 'boolean', initialValue: false }),
    defineField({ name: 'dot', title: 'End with a dot (●)', type: 'boolean', initialValue: true }),
    sizeStyle('size', 'Size (px)', 9, 60, 'Empty keeps the template’s.'),
    weightStyle('Empty is semibold.'),
    alignStyle(),
    belowStyle(),
  ],
  preview: { select: { title: 'text' }, prepare: ({ title }) => ({ title: title || '(empty)', subtitle: 'Subtitle' }) },
});
export const nlHeadline = defineType({
  name: 'nlHeadline',
  title: 'Headline',
  type: 'object',
  fieldsets: STYLE_SET,
  fields: [
    defineField({ name: 'text', title: 'Headline', type: 'text', rows: 3 }),
    defineField({
      name: 'size',
      title: 'Size (px)',
      type: 'number',
      description: 'Any size from 10 to 90. Empty keeps the template’s. On a phone a headline over 22 shrinks to 22.',
      validation: (rule) => rule.min(10).max(90),
    }),
    weightStyle('Empty is black (the heaviest).'),
    lineHeightStyle('Empty is 118. Lower brings the lines closer.'),
    alignStyle(),
    belowStyle(),
  ],
  preview: { select: { title: 'text' }, prepare: ({ title }) => ({ title: title || '(empty)', subtitle: 'Headline' }) },
});
export const nlText = defineType({
  name: 'nlText',
  title: 'Text',
  type: 'object',
  fieldsets: STYLE_SET,
  fields: [
    defineField({ name: 'body', title: 'Text', type: 'nlRichText' }),
    // Drawn by textInTwoColumns in src/newsletter/render.ts.
    st(defineField({
      name: 'columns',
      title: 'Columns',
      type: 'string',
      description: 'Two shares the paragraphs between two columns side by side, under a label or title that keeps the whole width. It needs at least two paragraphs, in a row of one column without a frame. On a phone the text is one column again.',
      options: { list: [{ title: 'One', value: '' }, { title: 'Two', value: 'two' }], layout: 'radio', direction: 'horizontal' },
    })),
    sizeStyle('size', 'Text size (px)', 9, 40, 'The size of Normal paragraphs. Empty keeps the template’s. A size picked on some words in the text wins.'),
    lineHeightStyle(),
    alignStyle(),
    belowStyle(),
  ],
  preview: {
    select: { body: 'body' },
    prepare: ({ body }) => ({
      title: (body ?? []).map((b: any) => (b.children ?? []).map((c: any) => c.text).join('')).join(' ').slice(0, 80) || '(empty)',
      subtitle: 'Text',
    }),
  },
});

const buttonFields = [
  defineField({ name: 'label', title: 'Text', type: 'text', rows: 3, description: 'Line breaks are kept: "book your / Discovery Tour / → here ←".' }),
  defineField({ name: 'url', title: 'Link', type: 'url', validation: (rule) => rule.uri({ scheme: ['http', 'https', 'mailto'] }) }),
  defineField({
    name: 'style',
    title: 'Look',
    type: 'string',
    options: { list: [{ title: 'Filled', value: 'oval' }, { title: 'Outlined', value: 'outline' }], layout: 'radio', direction: 'horizontal' },
    initialValue: 'oval',
  }),
  accent,
  st(defineField({
    name: 'colour',
    title: 'Colour',
    type: 'string',
    options: { list: [{ title: 'The template’s', value: '' }, { title: 'Yellow', value: 'highlight' }], layout: 'radio', direction: 'horizontal' },
  })),
  st(defineField({
    name: 'shape',
    title: 'Shape',
    type: 'string',
    description: 'Empty: an oval when filled, slightly rounded corners when outlined. Outlook on Windows draws every shape square.',
    options: {
      list: [
        { title: 'Oval', value: 'oval' },
        { title: 'Round ends (pill)', value: 'pill' },
        { title: 'Rounded corners', value: 'rounded' },
        { title: 'Square corners', value: 'square' },
      ],
      layout: 'radio',
      direction: 'horizontal',
    },
  })),
  sizeStyle('radius', 'Corner roundness (px)', 0, 60, 'For “Rounded corners”: 4 is barely rounded, 20 very. Empty is 8.'),
  sizeStyle('size', 'Text size (px)', 10, 30, 'Empty is 15.'),
];

export const nlButton = defineType({
  name: 'nlButton',
  title: 'Button',
  type: 'object',
  fieldsets: STYLE_SET,
  fields: [
    ...buttonFields,
    defineField({
      name: 'align',
      title: 'Position',
      type: 'string',
      options: { list: [{ title: 'Centre', value: 'center' }, { title: 'Left', value: 'left' }, { title: 'Right', value: 'right' }], layout: 'radio', direction: 'horizontal' },
      initialValue: 'center',
    }),
    belowStyle(),
  ],
  preview: { select: { title: 'label', subtitle: 'url' }, prepare: ({ title, subtitle }) => ({ title: (title || '(no text)').replace(/\n/g, ' '), subtitle: `Button · ${subtitle ?? 'no link'}` }) },
});

export const nlImage = defineType({
  name: 'nlImage',
  title: 'Image',
  type: 'object',
  fields: [
    picture('image', 'Image', { credit: true, hotspot: true, description: 'Give it alt text. To crop or zoom in, open the crop tool on the picture: drag the frame to keep a part of it, and move the circle onto what must stay in view when a shape below cuts it.' }),
    defineField({ name: 'url', title: 'Link', type: 'url', validation: (rule) => rule.uri({ scheme: ['http', 'https'] }) }),
    defineField({
      name: 'width',
      title: 'Width',
      type: 'string',
      options: {
        list: [
          { title: 'Full column', value: '' },
          { title: '75%', value: '75' },
          { title: '66%', value: '66' },
          { title: '50%', value: '50' },
          { title: '33%', value: '33' },
          { title: '25%', value: '25' },
          { title: 'Small (a logo)', value: 'small' },
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
      description: 'Of the column it is in. A small picture placed right after a button sits beside it.',
    }),
    defineField({
      name: 'align',
      title: 'Position',
      type: 'string',
      description: 'For a picture narrower than its column. Empty follows the row.',
      options: { list: ALIGNS, layout: 'radio', direction: 'horizontal' },
    }),
    defineField({
      name: 'aspect',
      title: 'Shape',
      type: 'string',
      options: {
        list: [
          { title: 'As uploaded', value: '' },
          { title: 'Landscape 4:3', value: '1.333' },
          { title: 'Wide 16:9', value: '1.778' },
          { title: 'Square', value: '1' },
          { title: 'Portrait 3:4', value: '0.75' },
        ],
      },
    }),
    belowField,
  ],
  preview: { select: { media: 'image', title: 'image.alt' }, prepare: ({ media, title }) => ({ media, title: title || 'Image', subtitle: 'Image' }) },
});

export const nlInfoCard = defineType({
  name: 'nlInfoCard',
  title: 'Info card',
  type: 'object',
  fields: [
    defineField({ name: 'title', title: 'Title', type: 'string', initialValue: 'Practical info' }),
    defineField({
      name: 'rows',
      title: 'Lines',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'nlInfoRow',
          fields: [
            defineField({ name: 'key', title: 'Name', type: 'string' }),
            defineField({ name: 'value', title: 'Value', type: 'text', rows: 2 }),
          ],
          preview: { select: { title: 'key', subtitle: 'value' } },
        }),
      ],
    }),
    defineField({ name: 'filled', title: 'Filled with the second colour (ochre)', type: 'boolean', initialValue: false }),
    defineField({ name: 'note', title: 'Note at the bottom', type: 'string', description: 'In the dotted oval: "free, upon registration".' }),
    st(defineField({
      name: 'layout',
      title: 'Values',
      type: 'string',
      description: 'On the right: "Sunday … 11–18:00" on one line, which makes the card much shorter.',
      options: { list: [{ title: 'Under the name', value: '' }, { title: 'On the right, same line', value: 'side' }], layout: 'radio', direction: 'horizontal' },
    })),
    st(defineField({
      name: 'lines',
      title: 'Line between the rows',
      type: 'string',
      description: 'Only with the values on the right.',
      options: { list: [{ title: 'No', value: '' }, { title: 'Yes', value: 'between' }], layout: 'radio', direction: 'horizontal' },
    })),
    sizeStyle('titleSize', 'Title size (px)', 9, 40, 'Empty is 17.'),
    weightStyle('Empty is medium.', 'titleWeight', 'Title weight'),
    st(defineField({
      name: 'titleCase',
      title: 'Title letters',
      type: 'string',
      options: { list: [{ title: 'ALL CAPITALS', value: '' }, { title: 'As typed', value: 'asis' }], layout: 'radio', direction: 'horizontal' },
    })),
    st(defineField({
      name: 'titleAlign',
      title: 'Title position',
      type: 'string',
      description: 'Empty is right.',
      options: { list: ALIGNS, layout: 'radio', direction: 'horizontal' },
    })),
    sizeStyle('keySize', 'Name size (px)', 9, 40, 'Empty is 16. A name too long for one line wraps and loses its line.'),
    weightStyle('Empty is semibold.', 'keyWeight', 'Name weight'),
    sizeStyle('valueSize', 'Value size (px)', 9, 40, 'Empty is 13.'),
    spacingStyle('Compact makes the card shorter, to line up with a photo beside it.'),
    belowStyle(),
  ],
  fieldsets: STYLE_SET,
  preview: { select: { title: 'title' }, prepare: ({ title }) => ({ title: title || 'Info card', subtitle: 'Info card' }) },
});

const richLines = (body: any): string[] =>
  (body ?? []).map((b: any) => (b.children ?? []).map((c: any) => c.text).join('').trim()).filter(Boolean);

export const nlList = defineType({
  name: 'nlList',
  title: 'List with lines',
  type: 'object',
  fieldsets: STYLE_SET,
  fields: [
    defineField({ name: 'items', title: 'Lines', type: 'array', of: [{ type: 'string' }] }),
    defineField({
      name: 'rich',
      title: 'Lines with bold or italic words',
      type: 'nlRichText',
      description: 'Instead of the lines above, when some words are bold, italic or a link: press Enter for each new line. When this is filled, the lines above are not shown.',
    }),
    sizeStyle('size', 'Text size (px)', 9, 40, 'Empty keeps the template’s.'),
    st(defineField({
      name: 'lines',
      title: 'Lines between the items',
      type: 'string',
      options: { list: [{ title: 'Yes', value: '' }, { title: 'No', value: 'none' }], layout: 'radio', direction: 'horizontal' },
    })),
    st(defineField({
      name: 'arrow',
      title: 'Arrow (↘) before each item',
      type: 'string',
      options: { list: [{ title: 'Yes', value: '' }, { title: 'No', value: 'none' }], layout: 'radio', direction: 'horizontal' },
    })),
    st(defineField({
      name: 'indent',
      title: 'Second line of a long item',
      type: 'string',
      options: { list: [{ title: 'Starts under the arrow', value: '' }, { title: 'Starts under the words', value: 'hang' }], layout: 'radio', direction: 'horizontal' },
    })),
    lineHeightStyle('Within an item. Empty is 140.'),
    st(defineField({
      name: 'spacing',
      title: 'Space between lines',
      type: 'string',
      description: 'Room above and below each item.',
      options: { list: [{ title: 'None', value: 'none' }, ...SPACINGS], layout: 'radio', direction: 'horizontal' },
    })),
    alignStyle(),
    belowStyle(),
  ],
  preview: {
    select: { items: 'items', rich: 'rich' },
    prepare: ({ items, rich }) => {
      const all = richLines(rich).length ? richLines(rich) : (items ?? []);
      return { title: all[0] ?? '(empty)', subtitle: `List · ${all.length} lines` };
    },
  },
});

/** The exhibition pass of the ticketing newsletter: a bar per show, its venue and dates under it. */
export const nlShows = defineType({
  name: 'nlShows',
  title: 'Exhibitions (bar, venue, dates)',
  type: 'object',
  fieldsets: STYLE_SET,
  fields: [
    defineField({
      name: 'items',
      title: 'Exhibitions',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'nlShow',
          fields: [
            defineField({ name: 'name', title: 'Artist', type: 'string', description: 'Upright, before the title: "Émile Desmedt." Leave empty for a title alone.' }),
            defineField({ name: 'title', title: 'Title', type: 'string', description: 'In italics: "Nevermind".' }),
            defineField({ name: 'venue', title: 'Venue', type: 'text', rows: 2 }),
            defineField({ name: 'dates', title: 'Dates', type: 'string', description: 'On the right: "→ 21.03.2027".' }),
            defineField({ name: 'url', title: 'Link', type: 'url', validation: (rule) => rule.uri({ scheme: ['http', 'https'] }) }),
          ],
          preview: {
            select: { name: 'name', title: 'title', venue: 'venue', dates: 'dates' },
            prepare: ({ name, title, venue, dates }) => ({ title: [name, title].filter(Boolean).join(' ') || '(empty)', subtitle: [venue, dates].filter(Boolean).join(' · ') }),
          },
        }),
      ],
    }),
    st(defineField({
      name: 'bar',
      title: 'Bar',
      type: 'string',
      options: { list: [{ title: 'Yellow', value: '' }, { title: 'Ochre', value: 'accent' }, { title: 'None', value: 'none' }], layout: 'radio', direction: 'horizontal' },
    })),
    sizeStyle('size', 'Text size (px)', 9, 40, 'Empty keeps the template’s.'),
    spacingStyle('Room around each bar.'),
    belowStyle(),
  ],
  preview: {
    select: { items: 'items' },
    prepare: ({ items }) => ({ title: (items ?? []).map((i: any) => i.title || i.name).filter(Boolean).join(', ') || '(empty)', subtitle: `Exhibitions · ${(items ?? []).length}` }),
  },
});

export const nlOffer = defineType({
  name: 'nlOffer',
  title: 'Offer box (dotted)',
  type: 'object',
  fields: [
    defineField({ name: 'title', title: 'Title', type: 'string', description: '"special rate"' }),
    defineField({ name: 'body', title: 'Text', type: 'nlRichText' }),
    defineField({ name: 'button', title: 'Button', type: 'object', fieldsets: STYLE_SET, fields: buttonFields }),
    accent,
  ],
  preview: { select: { title: 'title' }, prepare: ({ title }) => ({ title: title || 'Offer', subtitle: 'Offer box' }) },
});

export const nlVipCode = defineType({
  name: 'nlVipCode',
  title: 'VIP code',
  type: 'object',
  description: 'Each guest sees their own code (Mailchimp merge field *|VIPCODE|*).',
  fields: [defineField({ name: 'label', title: 'Label', type: 'string', initialValue: 'Your VIP code:' })],
  preview: { select: { title: 'label' }, prepare: ({ title }) => ({ title: title || 'Your VIP code:', subtitle: 'VIP code (personal)' }) },
});

export const nlFigures = defineType({
  name: 'nlFigures',
  title: 'Key figures',
  type: 'object',
  fields: [
    defineField({
      name: 'items',
      title: 'Figures',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'nlFigure',
          fields: [
            defineField({ name: 'number', title: 'Number', type: 'string', description: '"65"' }),
            defineField({ name: 'text', title: 'Text', type: 'string', description: '"exhibitors"' }),
          ],
          preview: { select: { title: 'number', subtitle: 'text' } },
        }),
      ],
    }),
  ],
  preview: { select: { items: 'items' }, prepare: ({ items }) => ({ title: (items ?? []).map((f: any) => `${f.number} ${f.text}`).join(', ') || 'Key figures', subtitle: 'Key figures' }) },
});

/** The website's block picker: a grid of wireframes, searchable, in groups. */
const picker = (groups: { name: string; title: string; of: string[] }[]) => ({
  insertMenu: {
    filter: true,
    groups,
    views: [{ name: 'grid' as const, previewImageUrl: (type: string) => `/section-previews/${type}.svg` }, { name: 'list' as const }],
  },
});

const ITEM_TYPES = ['nlLabel', 'nlSubtitle', 'nlHeadline', 'nlText', 'nlButton', 'nlImage', 'nlInfoCard', 'nlList', 'nlShows', 'nlOffer', 'nlVipCode', 'nlFigures'];

const words = (body: any[]) => (body ?? []).map((b: any) => (b.children ?? []).map((c: any) => c.text).join('')).join(' ');
const summary = (col: any) =>
  (col?.items ?? [])
    .map((i: any) => i.text ?? i.title ?? i.label ?? (i._type === 'nlImage' ? 'image' : i._type === 'nlVipCode' ? 'VIP code' : i._type === 'nlList' ? (richLines(i.rich)[0] ?? i.items?.[0]) : i._type === 'nlShows' ? (i.items?.[0]?.title ?? 'exhibitions') : i._type === 'nlFigures' ? 'key figures' : words(i.body)))
    .filter(Boolean)
    .join(' · ')
    .replace(/\n/g, ' ')
    .slice(0, 60);

export const nlColumn = defineType({
  name: 'nlColumn',
  title: 'Column',
  type: 'object',
  fields: [
    defineField({
      name: 'items',
      title: 'Content',
      type: 'array',
      of: ITEM_TYPES.map((type) => defineArrayMember({ type })),
      options: picker([
        { name: 'words', title: 'Words', of: ['nlLabel', 'nlSubtitle', 'nlHeadline', 'nlText', 'nlList', 'nlShows'] },
        { name: 'pictures', title: 'Pictures and buttons', of: ['nlImage', 'nlButton'] },
        { name: 'boxes', title: 'Boxes', of: ['nlInfoCard', 'nlOffer', 'nlFigures', 'nlVipCode'] },
      ]),
    }),
  ],
  preview: { select: { items: 'items' }, prepare: ({ items }) => ({ title: summary({ items }) || 'Empty column', subtitle: `Column · ${(items ?? []).length} item${(items ?? []).length === 1 ? '' : 's'}` }) },
});

/* ------------------------------------------------------------ sections */

const hidden = defineField({ name: 'hidden', title: 'Hide this section', type: 'boolean', initialValue: false });

/**
 * Every section's dialog has two tabs: Content (what it says) and Style (a
 * few ready-made looks, Kamindu 2026-12-03). The looks are names, drawn by
 * src/newsletter/render.ts in each theme's colours, never free values.
 */
const TABS = [
  { name: 'content', title: 'Content', default: true },
  { name: 'style', title: 'Style' },
];
/** An exact number on a section's Style tab; empty keeps the template's. */
const styleNumber = (name: string, title: string, min: number, max: number, description: string) =>
  defineField({ name, title, type: 'number', group: 'style', description, validation: (rule) => rule.min(min).max(max) });

const choice = (name: string, title: string, list: { title: string; value: string | number }[], o: { description?: string; initialValue?: string | number; vertical?: boolean } = {}) =>
  defineField({
    name,
    title,
    type: typeof list[0].value === 'number' ? 'number' : 'string',
    group: 'style',
    description: o.description,
    initialValue: o.initialValue,
    options: { list, layout: 'radio', direction: o.vertical ? 'vertical' : 'horizontal' },
  } as any);

export const nlRow = defineType({
  name: 'nlRow',
  title: 'Row (one or two columns)',
  type: 'object',
  groups: TABS,
  fields: [
    /**
     * One list of up to two columns rather than a `left` and a `right`
     * field: two fields store every item type twice over in the dataset's
     * attribute count, a list once.
     */
    defineField({
      name: 'columns',
      title: 'Columns',
      type: 'array',
      group: 'content',
      description: 'One column is the whole width, two sit side by side. On a phone the second goes under the first.',
      of: [defineArrayMember({ type: 'nlColumn' })],
      validation: (rule) => rule.max(2),
    }),
    choice('background', 'Background', [
      { title: 'None', value: '' },
      { title: 'Yellow', value: 'highlight' },
      { title: 'Ochre', value: 'accent' },
      { title: 'Header colour', value: 'header' },
    ], { description: 'On yellow or ochre the words turn black, whatever the template.' }),
    choice('frame', 'Frame', [
      { title: 'None', value: '' },
      { title: 'Thin line', value: 'line' },
      { title: 'Dotted', value: 'dotted' },
    ], { description: 'A box around the row, set in from the edges. A background goes inside it.' }),
    choice('textAlign', 'Text', [
      { title: 'Left', value: '' },
      { title: 'Centred', value: 'center' },
      { title: 'Right', value: 'right' },
    ], { description: 'Every item in the row, unless the item’s own Style says otherwise.' }),
    choice('spacing', 'Space above and below', [
      { title: 'Normal', value: '' },
      { title: 'More', value: 'airy' },
    ]),
    choice('align', 'Two columns aligned', [
      { title: 'At the top', value: 'top' },
      { title: 'In the middle', value: 'middle' },
    ], { initialValue: 'top' }),
    { ...hidden, group: 'content' },
  ],
  preview: {
    select: { columns: 'columns', hidden: 'hidden' },
    prepare: ({ columns, hidden: h }) => ({
      title: (columns ?? []).map(summary).filter(Boolean).join('  |  ') || 'Empty row',
      subtitle: `${(columns ?? []).filter((c: any) => c?.items?.length).length > 1 ? 'Two columns' : 'Full width'}${h ? ' · hidden' : ''}`,
    }),
  },
});

export const nlHeader = defineType({
  name: 'nlHeader',
  title: 'Title band',
  type: 'object',
  description: 'The big title on the theme’s header colour: "ceramic brussels monthly / November edition". Use as many as you like, anywhere in the newsletter.',
  groups: TABS,
  fields: [
    defineField({ name: 'title', title: 'Title', type: 'text', rows: 2, group: 'content' }),
    defineField({ name: 'edition', title: 'Second line', type: 'string', group: 'content' }),
    choice('style', 'Colour', [
      { title: 'The template’s band', value: '' },
      { title: 'Yellow', value: 'highlight' },
      { title: 'Ochre', value: 'accent' },
      { title: 'No colour', value: 'plain' },
    ], { vertical: true }),
    choice('align', 'Title', [
      { title: 'Left', value: '' },
      { title: 'Centred', value: 'center' },
      { title: 'Right', value: 'right' },
    ]),
    styleNumber('titleSize', 'Title size (px)', 16, 100, 'Empty keeps the template’s (40, or 72 for Basel). On a phone a title over 32 shrinks to 32.'),
    { ...choice('titleWeight', 'Title weight', WEIGHTS), description: 'Empty keeps the template’s.' },
    styleNumber('editionSize', 'Second line size (px)', 10, 60, 'Empty is 31.'),
    choice('editionCase', 'Second line letters', [
      { title: 'ALL CAPITALS', value: '' },
      { title: 'As typed', value: 'asis' },
    ]),
    { ...defineField({
      name: 'image',
      title: 'Picture',
      type: 'image',
      description: 'Instead of the colour, about 1320 × 530; its shape gives the band its height. A finished picture with the words drawn in: leave Title and Second line empty, and write the words in its alt text. A background without words: the title goes over it, in black.',
      options: { hotspot: true },
      fields: [altField],
    }), group: 'style' },
    { ...defineField({ name: 'marks', title: 'Logo and dates at the bottom of the picture', type: 'boolean', description: 'In black, for a background without words.' }), group: 'style' },
    choice('fade', 'Band', [
      { title: 'Fading into the page', value: '' },
      { title: 'Flat', value: 'flat' },
    ]),
    { ...hidden, group: 'content' },
  ],
  preview: { select: { title: 'title', subtitle: 'edition' }, prepare: ({ title, subtitle }) => ({ title: title || 'Title band', subtitle: `Title band${subtitle ? ` · ${subtitle}` : ''}` }) },
});

export const nlBanner = defineType({
  name: 'nlBanner',
  title: 'Yellow banner',
  type: 'object',
  groups: TABS,
  fields: [
    defineField({ name: 'text', title: 'Text', type: 'string', group: 'content' }),
    defineField({ name: 'url', title: 'Link', type: 'url', group: 'content' }),
    choice('style', 'Look', [
      { title: 'Yellow, glowing (as in the campaigns)', value: '' },
      { title: 'Yellow, flat', value: 'flat' },
      { title: 'Ochre', value: 'accent' },
      { title: 'Dotted outline', value: 'outline' },
      { title: 'Reversed (the text colour as the band)', value: 'inverse' },
    ], { vertical: true }),
    { ...hidden, group: 'content' },
  ],
  preview: { select: { title: 'text' }, prepare: ({ title }) => ({ title: title || 'Banner', subtitle: 'Yellow banner' }) },
});

export const nlHero = defineType({
  name: 'nlHero',
  title: 'Top photo with title',
  type: 'object',
  groups: TABS,
  fields: [
    { ...picture('image', 'Photo', { hotspot: true, description: 'Cut to 660 × 283 around its focus point.' }), group: 'content' },
    defineField({ name: 'title', title: 'Title', type: 'text', rows: 2, group: 'content' }),
    defineField({ name: 'url', title: 'Link (title under the photo only)', type: 'url', group: 'content' }),
    choice('layout', 'Layout', [
      { title: 'Title over the photo, with the logo', value: 'over' },
      { title: 'Title under the photo', value: 'under' },
      { title: 'Title under the photo, on a yellow band', value: 'band' },
    ], { initialValue: 'over', vertical: true }),
    choice('titleSize', 'Title size', [
      { title: 'Smaller', value: 'small' },
      { title: 'Normal', value: '' },
      { title: 'Larger', value: 'large' },
    ]),
    { ...hidden, group: 'content' },
  ],
  preview: { select: { title: 'title', media: 'image' }, prepare: ({ title, media }) => ({ title: title || 'Top photo', media, subtitle: 'Top photo' }) },
});

export const nlRule = defineType({
  name: 'nlRule',
  title: 'Line',
  type: 'object',
  fields: [
    { ...choice('style', 'Style', [
      { title: 'Thin line', value: '' },
      { title: 'Thick line', value: 'thick' },
      { title: 'Dotted line', value: 'dotted' },
      { title: 'Ochre line', value: 'accent' },
      { title: 'Space only, no line', value: 'space' },
    ], { vertical: true }), group: undefined },
    hidden,
  ],
  preview: {
    select: { style: 'style' },
    prepare: ({ style }) => ({ title: style === 'space' ? '(space)' : style === 'dotted' ? '· · · · · ·' : style === 'thick' ? '▬▬▬▬' : '———', subtitle: 'Line between rows' }),
  },
});

export const nlPartners = defineType({
  name: 'nlPartners',
  title: 'Partner logos',
  type: 'object',
  groups: TABS,
  fields: [
    defineField({
      name: 'logos',
      title: 'Logos',
      type: 'array',
      group: 'content',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'nlLogo',
          fields: [picture('image', 'Logo'), defineField({ name: 'url', title: 'Link', type: 'url' })],
          preview: { select: { media: 'image', title: 'image.alt' } },
        }),
      ],
    }),
    choice('perLine', 'Logos per line', [
      { title: '2', value: 2 },
      { title: '3', value: 3 },
      { title: '4', value: 4 },
    ], { description: 'Empty is two. A single logo is always the whole width.' }),
    styleNumber('logoWidth', 'Largest logo width (px)', 30, 660, 'Each logo is at most this wide, centred in its place. Empty fills its place (330 at two per line).'),
    choice('background', 'Background', [
      { title: 'None', value: '' },
      { title: 'White strip', value: 'white' },
    ], { description: 'For dark logos in the black VIP template.' }),
    { ...hidden, group: 'content' },
  ],
  preview: { select: { logos: 'logos' }, prepare: ({ logos }) => ({ title: `${(logos ?? []).length} logos`, subtitle: 'Partner logos' }) },
});

/* ------------------------------------------------------------ document */

export const newsletter = defineType({
  name: 'newsletter',
  title: 'Newsletter',
  type: 'document',
  icon: EnvelopeIcon,
  groups: [
    { name: 'content', title: 'Content', default: true },
    { name: 'settings', title: 'Settings' },
  ],
  fields: [
    defineField({
      name: 'title',
      title: 'Name',
      type: 'string',
      group: 'settings',
      description: 'For you and the Mailchimp campaign list, not shown to readers: "VIP news, November 2026 (EN)".',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'theme',
      title: 'Template',
      type: 'string',
      group: ['settings', 'content'],
      options: { list: THEME_OPTIONS, layout: 'radio' },
      initialValue: 'monthly',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'language',
      title: 'Language',
      type: 'string',
      group: 'settings',
      options: { list: [{ title: 'English', value: 'en' }, { title: 'Français', value: 'fr' }, { title: 'Nederlands', value: 'nl' }], layout: 'radio', direction: 'horizontal' },
      initialValue: 'en',
    }),
    defineField({
      name: 'subject',
      title: 'Subject line',
      type: 'string',
      group: ['settings', 'content'],
      validation: (rule) => rule.required().max(150),
    }),
    defineField({
      name: 'previewText',
      title: 'Preview text',
      type: 'string',
      group: ['settings', 'content'],
      description: 'The grey line after the subject in the inbox.',
      validation: (rule) => rule.max(150),
    }),
    defineField({
      name: 'translations',
      title: 'Other languages',
      type: 'object',
      group: 'settings',
      description: 'The web version of this newsletter in the other languages (Mailchimp’s campaign link). Filled ones get a button at the top.',
      options: { collapsible: true, collapsed: true },
      fields: (['en', 'fr', 'nl'] as const).map((l) => defineField({ name: l, title: { en: 'English', fr: 'Français', nl: 'Nederlands' }[l], type: 'url' })),
    }),
    defineField({
      name: 'footer',
      title: 'Footer',
      type: 'string',
      group: 'settings',
      options: { list: [{ title: 'ceramic brussels', value: 'brussels' }, { title: 'ceramic basel', value: 'basel' }], layout: 'radio', direction: 'horizontal' },
      description: 'Leave empty for the template’s own.',
    }),
    defineField({
      name: 'headingsAs',
      title: 'Headings sent as',
      type: 'string',
      group: 'settings',
      options: {
        list: [
          { title: 'Text: Noi Grotesk where the mail app can show it (Apple Mail, iPhone), Helvetica or Arial elsewhere (Gmail, Outlook)', value: 'text' },
          { title: 'Pictures: every word in Noi Grotesk drawn as a picture - titles, buttons and text - so it looks the same in Gmail too', value: 'images' },
        ],
        layout: 'radio',
      },
      initialValue: 'text',
      description:
        'Pictures are drawn when you send a test or prepare. Outlook on Windows, which blocks pictures, still gets the words as text; elsewhere, with pictures blocked, the words show in their colour. Always text: the VIP code, a paragraph that links to two different places, and Mailchimp’s unsubscribe lines.',
    }),
    defineField({
      name: 'sections',
      title: 'Sections',
      type: 'array',
      group: 'content',
      of: ['nlHeader', 'nlBanner', 'nlHero', 'nlRow', 'nlRule', 'nlPartners'].map((type) => defineArrayMember({ type })),
      options: picker([
        { name: 'top', title: 'Top', of: ['nlHeader', 'nlBanner', 'nlHero'] },
        { name: 'content', title: 'Content', of: ['nlRow', 'nlRule', 'nlHeader'] },
        { name: 'end', title: 'End', of: ['nlPartners'] },
      ]),
    }),
    /**
     * Written by the send pane, never typed: the Mailchimp campaign this
     * newsletter is (one per newsletter, updated until sent) and every test
     * and send, with who did it.
     */
    defineField({
      name: 'mailchimp',
      title: 'Mailchimp',
      type: 'object',
      group: 'settings',
      readOnly: true,
      options: { collapsible: true, collapsed: true },
      fields: [
        defineField({ name: 'campaignId', title: 'Campaign id', type: 'string' }),
        defineField({ name: 'webId', title: 'Campaign web id', type: 'number' }),
        defineField({ name: 'status', title: 'Status', type: 'string' }),
        defineField({ name: 'archiveUrl', title: 'Web version', type: 'url' }),
        defineField({
          name: 'log',
          title: 'History',
          type: 'array',
          of: [
            defineArrayMember({
              type: 'object',
              name: 'nlSendLog',
              fields: [
                defineField({ name: 'at', title: 'When', type: 'datetime' }),
                defineField({ name: 'by', title: 'Who', type: 'string' }),
                defineField({ name: 'action', title: 'What', type: 'string' }),
                defineField({ name: 'detail', title: 'Detail', type: 'string' }),
              ],
              preview: { select: { title: 'action', subtitle: 'detail', at: 'at', by: 'by' }, prepare: ({ title, subtitle, at, by }) => ({ title: `${title} · ${by ?? ''}`, subtitle: `${at ? new Date(at).toLocaleString() : ''} ${subtitle ?? ''}` }) },
            }),
          ],
        }),
      ],
    }),
  ],
  orderings: [{ title: 'Newest first', name: 'updatedDesc', by: [{ field: '_updatedAt', direction: 'desc' }] }],
  preview: {
    select: { title: 'title', theme: 'theme', language: 'language', status: 'mailchimp.status', media: 'sections.0.image' },
    prepare: ({ title, theme, language, status }) => ({
      title: title || 'Newsletter',
      subtitle: [theme, (language ?? 'en').toUpperCase(), status === 'sent' ? 'sent' : status ? `Mailchimp: ${status}` : 'not sent'].filter(Boolean).join(' · '),
    }),
  },
});

export const newsletterTypes = [
  nlRichText,
  nlLabel,
  nlSubtitle,
  nlHeadline,
  nlText,
  nlButton,
  nlImage,
  nlInfoCard,
  nlList,
  nlShows,
  nlOffer,
  nlVipCode,
  nlFigures,
  nlColumn,
  nlRow,
  nlHeader,
  nlBanner,
  nlHero,
  nlRule,
  nlPartners,
];
