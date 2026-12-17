# Newsletter module (Studio → Mailchimp)

Roy, 2026-11-25: "start working on newsletter cms in Sanity. Lilanga, you do
the designs and all the templates that you already received. You create one
template for each, and Kamindu, you can do the technical setup."

Plan sent to Roy the same day: stage 1 the VIP template in Mailchimp
(Lilanga, `newsletter-vip`), stage 2 this module (about two weeks), stage 3
fixes after Félicie tries it, stage 4 scheduling and stats if needed.

## How it fits together

| Piece | File | Owner |
| :-- | :-- | :-- |
| Themes: colours, sizes, footer per template | `src/newsletter/themes.ts` | Lilanga (values), Kamindu (shape) |
| Renderer: a newsletter document → email HTML | `src/newsletter/render.ts` | Lilanga (markup of each block), Kamindu (plumbing) |
| Studio document and its blocks | `src/sanity/schemaTypes/documents/newsletter.tsx` | Kamindu |
| "Preview & send" tab | `src/sanity/components/NewsletterPane.tsx` | Kamindu |
| Mailchimp API (Worker) | `src/server/routes/newsletter-mailchimp.ts` | Kamindu |
| White logo over the top photo | `public/assets/newsletter/wordmark-white.png` | Lilanga (from `newsletter-vip`) |

`render.ts` has no imports from Astro, Sanity or the DOM. The Studio runs
it in the browser for the preview, and the HTML it produces there is
exactly what a test or a send posts to Mailchimp: there is no second
renderer that could disagree.

## The content model

A newsletter is one campaign in one language: **Template** (the theme),
**Subject line**, **Preview text**, the other languages' web versions (they
become the "Lire en français" / "In het Nederlands lezen" buttons), the
footer (ceramic brussels or ceramic basel), and **Sections**:

- **Title band**: the big title on the header colour (monthly, Basel).
- **Yellow banner**: "our new website is live! →".
- **Top photo with title**: title over the photo with the logo (a
  background image, VML for Outlook), or title under it.
- **Row**: a list of one or two columns (never a `left` and a `right` field: see the attribute budget below); a column is a stack of **label bar**,
  **subtitle**, **headline**, **text**, **button** (oval or outlined),
  **image** (full column, or small: beside the button it follows), **info card**, **list with lines**, **offer box (dotted)**,
  **VIP code** (`*|VIPCODE|*`), **key figures**. Background: none,
  yellow, ochre or the header colour.
- **Line** between rows, **Partner logos** (two per line).

Every section's dialog has two tabs, **Content** and **Style** (2026-12-03).
Style offers a few ready-made looks, drawn by `render.ts` in the theme's
colours: title band (template's band, yellow, ochre, no colour; left or
centred), banner (glowing or flat yellow, ochre, dotted outline, reversed),
top photo (title over, under, or under on a yellow band; three title sizes),
row (background, frame: none / thin line / dotted, text left or centred,
more space, two columns aligned top or middle; on yellow or ochre the words
turn black), line (thin, thick, dotted, ochre, space only), partner logos
(2, 3 or 4 per line, white strip behind them).

**Exact values** (Félicie, 2026-12-15 and her ticketing PDF, 2026-12-17).
Every item has a collapsed **Style** group: size, weight, alignment, line
spacing, **space below**, button shape and colour, and so on. All optional:
**an empty value must draw the item exactly as before** - compare the HTML
of every saved newsletter, old code against new, before pushing a change to
`render.ts`. For the ticketing design: info card values on the right
(`layout: 'side'`), list lines with bold or italic words (`rich`, shown
instead of `items`), the **Exhibitions** block (`nlShows`: a bar, the venue,
its dates on the right), and a **picture** in the title band - a finished
one alone, or a background with the title over it and the fair's logo and
dates (`public/assets/newsletter/*-black.png`, change the dates each edition).

**Headings sent as** (Settings, 2026-12-03). Gmail and Outlook on Windows
load no web font, so there Noi Grotesk falls back to Helvetica/Arial.
**Text** (the default, and what an older newsletter without the field
does) sends live text exactly as before. **Pictures** draws labels,
headlines and button words in Noi Grotesk: `render.ts` lists each one as a
`TextSpec` (words, size, weight, colours, the width it has) and puts a
picture in its place when it is given one, keeping the live text inside
`<!--[if mso]>` so Outlook on Windows - which blocks pictures - shows text,
never a "download pictures" box. Elsewhere the alt text is the words, in
the heading's colour. The drawing is `src/sanity/components/newsletterPictures.ts`,
in the Studio's browser with canvas and the site's own WOFF2 files: data
URLs in the preview, uploaded to Sanity assets (`nlt-<hash>.png`, twice the
size, solid background) on a test or a prepare, so the server and the send
route are unchanged. Since 2026-12-03 that is every word in Noi Grotesk:
the titles, banner, labels, subtitles, headlines, buttons, cards, offers,
lists, figures, language buttons, the footer's Instagram, and the text
itself, one picture per paragraph with its bold, italic, highlight, yellow
underline, colour, size, drop capital and bullet drawn in. A paragraph
whose link is one address is a linked picture; one that links to two
places, or holds a merge tag (`*|VIPCODE|*`), stays live text. Small text
across the whole sheet gets a second picture at the phone's width
(`.pic-desk` / `.pic-phone`), or it would shrink unreadably on a phone.
Mailchimp's legal footer stays Helvetica. Italics are the upright files
slanted by the browser until the italic WOFF2s exist.

Every section can be hidden. The text editor offers the styles as fixed
choices: large, small, italic paragraph, drop capital; bold, italic,
**yellow background**, **yellow underline**; **text colour** (yellow, ochre,
grey) and **text size** (12/18/24/32/40), plus links. A theme decides what
each one looks like, so restyling never touches content.

## The four starters

**+ New** in the Newsletters pane offers Lilanga's four campaigns ready-made
(`src/newsletter/starters.ts`), then an empty newsletter. They are code: a
newsletter made from one is a copy. The VIP one does not carry the hotel's
code, which must not enter the public dataset; it points to the hotel deal
page instead.

Their pictures are in the Sanity library (`src/newsletter/starterImages.ts`,
written by `scripts/newsletter-starter-images.mjs`). Sections and column
content are added from a grid of wireframes, as on the website's pages
(`npm run previews` draws them).

## The attribute budget

Sanity's free plan caps the dataset at **2,000 attributes**: every distinct
field path and value type, counted once however many documents use it
(array positions do not count). On 2026-11-27 the site stood at 1,938,
mostly because every rich-text field is stored three times over (EN, FR,
NL). A newsletter field costs attributes the first time anyone fills it,
so the schema is kept lean on purpose:

- a row's columns are **one list** (`columns`, at most two), so every item
  type is counted once, not once per side;
- newsletter images are **plain images with alt text** (plus a credit on
  content images, a focus point on the top photo only), not the site's
  `figure` with its caption, work title, year, crop and hotspot.

That brought what a newsletter using every block can add from about 118
attributes to 54; the dataset was 1,919 after the sample draft moved to the
new shape. Check before adding a field or block:
`GET https://5hqzhin7.api.sanity.io/v2021-06-07/data/stats/production`
(with a token) answers `fields.count`. The real fix is the Growth plan,
asked of Roy on 2026-11-27.

## Sending

A newsletter opens as two panes (Roy, 30 Nov): the form on the left, the
email on the right at desktop (700 px) or phone (375 px) width, shrunk to fit
and following each edit a moment after the typing stops. It is patched in
place (`src/newsletter/patchPreview.ts`), so it does not flash or lose its
scroll. Below 1100 px of window the preview stays a tab. Under it, in the
**Test & send with Mailchimp** bar:

1. **Connect to Mailchimp** lists the audiences, their saved segments and
   their tags. Either one saved segment, or several tags (2026-12-03, Roy):
   people with **any** of the ticked tags, or with **all** of them - a
   Mailchimp condition on the list's static segments, so Prepare's count
   is Mailchimp's own. Saved segments cannot be combined this way.
2. **Send a test** to up to five addresses (creates or updates the
   campaign; a newsletter keeps one campaign until it is sent).
3. **Prepare** needs the changes published; it builds the campaign and
   answers with Mailchimp's recipient count and send checklist.
4. **Send to N people…** asks once more with that number. Any edit since
   Prepare, published or not, means preparing again. The server
   refuses if the count changed in between.

Duplicating a newsletter leaves its Mailchimp campaign behind, so a copy is
always a new campaign.

Every test, prepare and send is written to the document's Mailchimp
history with the person's name. Only **Sanity administrators** of the
project can use it (the same check as the VIP guest list,
`src/server/sanityIdentity.ts`); Félicie needs that role.

## Still to do

- **The `MAILCHIMP_API_KEY` Pages secret** (production, and preview for
  testing). Ask for a fresh, dedicated key: the old one has sat in the
  WhatsApp group since 23 Sept. Until it is set the pane says "Mailchimp
  is not connected yet".
- **Lilanga**: match each block's markup in `render.ts` to the four
  templates (spacing, the monthly and Basel headers, the galleries title
  GIF, the video still), and check the themes' values.
- A lighter title picture for the galleries starter (the original GIF is
  8.4 MB; its slot is empty, a grey box in the preview).
- Test sends to Gmail, Outlook (Windows and Mac) and iPhone.
- Noi Grotesk licence for email (Léo), and the italic files.
- Like all content here, a saved newsletter is readable through the public
  API before it is sent.
