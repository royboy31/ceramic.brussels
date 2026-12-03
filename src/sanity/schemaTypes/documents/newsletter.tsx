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

const plain = (name: string, title: string, field: { title: string; rows?: number; description?: string }, extra: any[] = []) =>
  defineType({
    name,
    title,
    type: 'object',
    fields: [
      defineField({ name: 'text', title: field.title, type: field.rows ? 'text' : 'string', rows: field.rows, description: field.description }),
      ...extra,
    ],
    preview: { select: { title: 'text' }, prepare: ({ title }: { title?: string }) => ({ title: title || '(empty)', subtitle: title ? field.title : undefined }) },
  } as any);

const accent = defineField({ name: 'accent', title: 'In the second colour (ochre)', type: 'boolean', initialValue: false });

export const nlLabel = plain('nlLabel', 'Label bar', { title: 'Label', description: 'The bar over a column: "your exclusive VIP access", "agenda"…' }, [accent]);
export const nlSubtitle = defineType({
  name: 'nlSubtitle',
  title: 'Subtitle',
  type: 'object',
  fields: [
    defineField({ name: 'text', title: 'Subtitle', type: 'string' }),
    defineField({ name: 'upright', title: 'Upright capitals instead of italic', type: 'boolean', initialValue: false }),
    defineField({ name: 'dot', title: 'End with a dot (●)', type: 'boolean', initialValue: true }),
  ],
  preview: { select: { title: 'text' }, prepare: ({ title }) => ({ title: title || '(empty)', subtitle: 'Subtitle' }) },
});
export const nlHeadline = defineType({
  name: 'nlHeadline',
  title: 'Headline',
  type: 'object',
  fields: [
    defineField({ name: 'text', title: 'Headline', type: 'text', rows: 3 }),
    defineField({
      name: 'size',
      title: 'Size',
      type: 'number',
      options: { list: [18, 22, 26, 32, 40].map((v) => ({ title: `${v}`, value: v })), layout: 'radio', direction: 'horizontal' },
      description: 'Leave empty for the theme’s size.',
    }),
  ],
  preview: { select: { title: 'text' }, prepare: ({ title }) => ({ title: title || '(empty)', subtitle: 'Headline' }) },
});
export const nlText = defineType({
  name: 'nlText',
  title: 'Text',
  type: 'object',
  fields: [defineField({ name: 'body', title: 'Text', type: 'nlRichText' })],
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
    options: { list: [{ title: 'Oval, filled', value: 'oval' }, { title: 'Outlined', value: 'outline' }], layout: 'radio', direction: 'horizontal' },
    initialValue: 'oval',
  }),
  accent,
];

export const nlButton = defineType({
  name: 'nlButton',
  title: 'Button',
  type: 'object',
  fields: [
    ...buttonFields,
    defineField({
      name: 'align',
      title: 'Position',
      type: 'string',
      options: { list: [{ title: 'Centre', value: 'center' }, { title: 'Left', value: 'left' }], layout: 'radio', direction: 'horizontal' },
      initialValue: 'center',
    }),
  ],
  preview: { select: { title: 'label', subtitle: 'url' }, prepare: ({ title, subtitle }) => ({ title: (title || '(no text)').replace(/\n/g, ' '), subtitle: `Button · ${subtitle ?? 'no link'}` }) },
});

export const nlImage = defineType({
  name: 'nlImage',
  title: 'Image',
  type: 'object',
  fields: [
    picture('image', 'Image', { credit: true, description: 'Give it alt text. A shape below cuts it around the middle.' }),
    defineField({ name: 'url', title: 'Link', type: 'url', validation: (rule) => rule.uri({ scheme: ['http', 'https'] }) }),
    defineField({
      name: 'width',
      title: 'Width',
      type: 'string',
      options: { list: [{ title: 'Full column', value: '' }, { title: 'Small (a logo)', value: 'small' }], layout: 'radio', direction: 'horizontal' },
      description: 'A small picture placed right after a button sits beside it.',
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
  ],
  preview: { select: { title: 'title' }, prepare: ({ title }) => ({ title: title || 'Info card', subtitle: 'Info card' }) },
});

export const nlList = defineType({
  name: 'nlList',
  title: 'List with lines',
  type: 'object',
  fields: [defineField({ name: 'items', title: 'Lines', type: 'array', of: [{ type: 'string' }] })],
  preview: { select: { items: 'items' }, prepare: ({ items }) => ({ title: (items ?? [])[0] ?? '(empty)', subtitle: `List · ${(items ?? []).length} lines` }) },
});

export const nlOffer = defineType({
  name: 'nlOffer',
  title: 'Offer box (dotted)',
  type: 'object',
  fields: [
    defineField({ name: 'title', title: 'Title', type: 'string', description: '"special rate"' }),
    defineField({ name: 'body', title: 'Text', type: 'nlRichText' }),
    defineField({ name: 'button', title: 'Button', type: 'object', fields: buttonFields }),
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

const ITEM_TYPES = ['nlLabel', 'nlSubtitle', 'nlHeadline', 'nlText', 'nlButton', 'nlImage', 'nlInfoCard', 'nlList', 'nlOffer', 'nlVipCode', 'nlFigures'];

const words = (body: any[]) => (body ?? []).map((b: any) => (b.children ?? []).map((c: any) => c.text).join('')).join(' ');
const summary = (col: any) =>
  (col?.items ?? [])
    .map((i: any) => i.text ?? i.title ?? i.label ?? (i._type === 'nlImage' ? 'image' : i._type === 'nlVipCode' ? 'VIP code' : i._type === 'nlList' ? i.items?.[0] : i._type === 'nlFigures' ? 'key figures' : words(i.body)))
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
        { name: 'words', title: 'Words', of: ['nlLabel', 'nlSubtitle', 'nlHeadline', 'nlText', 'nlList'] },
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
    ]),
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
  description: 'The big title on the theme’s header colour: "ceramic brussels monthly / November edition".',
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
        { name: 'content', title: 'Content', of: ['nlRow', 'nlRule'] },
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
