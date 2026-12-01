/**
 * The four newsletters as ready-made starting points (Roy, 2026-11-30: "we
 * have to create all the templates that they sent us already and include
 * them"): Félicie's campaigns as Lilanga rebuilt them
 * (newsletters/mailchimp/*.html on `newsletter-vip`), block for block, in the
 * module's own blocks. templates.ts offers them under + New; a newsletter
 * made from one is a copy, so editing this file never touches it.
 *
 * Left out on purpose:
 * - the galleries title GIF: 8.4 MB, downloaded by every reader. Its slot is
 *   empty; the Studio preview draws a grey box there until a picture is
 *   chosen (an email leaves it out);
 * - links the campaigns only had as Mailchimp tracking links, and the
 *   other-language addresses, which are each campaign's own;
 * - the hotel's code. It is a setting in D1 and never in the public dataset
 *   (docs/vip-access.md), and a newsletter is saved in that dataset.
 */

import { STARTER_IMAGES } from './starterImages';

type Any = Record<string, any>;

const SITE = 'https://www.ceramic.brussels/en';

/** Every object in a Sanity array needs a key; here it is its position. */
function keyed(value: any, path = 'n'): any {
  if (Array.isArray(value)) {
    return value.map((v, i) => (v && typeof v === 'object' ? { _key: `${path}${i}`, ...keyed(v, `${path}${i}`) } : v));
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, keyed(v, `${path}${k[0]}`)]));
  }
  return value;
}

/** One paragraph: **bold**, _italic_, [text](link). */
function p(source: string, style = 'normal'): Any {
  const markDefs: Any[] = [];
  const children: Any[] = [];
  const parse = (s: string, marks: string[]) => {
    const m = s.match(/\[([^\]]+)\]\(([^)]+)\)|\*\*(.+?)\*\*|_(.+?)_/);
    if (!m) {
      if (s) children.push({ _type: 'span', text: s, marks });
      return;
    }
    if (m.index) parse(s.slice(0, m.index), marks);
    if (m[1]) {
      const key = `l${markDefs.length}`;
      markDefs.push({ _key: key, _type: 'link', href: m[2] });
      parse(m[1], [...marks, key]);
    } else if (m[3]) parse(m[3], [...marks, 'strong']);
    else parse(m[4], [...marks, 'em']);
    parse(s.slice((m.index ?? 0) + m[0].length), marks);
  };
  parse(source, []);
  return { _type: 'block', style, markDefs, children };
}

const label = (text: string, accent = false): Any => ({ _type: 'nlLabel', text, ...(accent ? { accent } : {}) });
const box = (title: string, words: string): Any => ({ _type: 'nlOffer', title, body: [p(words)], accent: true });
const subtitle = (text: string): Any => ({ _type: 'nlSubtitle', text, dot: true, upright: false });
const headline = (text: string): Any => ({ _type: 'nlHeadline', text });
const text = (...body: Any[]): Any => ({ _type: 'nlText', body });
const button = (words: string, url?: string, style: 'oval' | 'outline' = 'oval'): Any => ({
  _type: 'nlButton',
  label: words,
  ...(url ? { url } : {}),
  style,
  align: 'center',
});
const picture = (alt: string, key?: keyof typeof STARTER_IMAGES): Any => ({
  _type: 'image',
  alt,
  ...(key ? { asset: { _type: 'reference', _ref: STARTER_IMAGES[key] } } : {}),
});
const image = (alt: string, key?: keyof typeof STARTER_IMAGES): Any => ({ _type: 'nlImage', image: picture(alt, key) });
const list = (...items: string[]): Any => ({ _type: 'nlList', items });
const figures = (...items: [string, string][]): Any => ({
  _type: 'nlFigures',
  items: items.map(([number, words]) => ({ _type: 'nlFigure', number, text: words })),
});
const card = (title: string, rows: [string, string][], note?: string): Any => ({
  _type: 'nlInfoCard',
  title,
  rows: rows.map(([key, value]) => ({ _type: 'nlInfoRow', key, value })),
  ...(note ? { note } : {}),
});

const row = (columns: Any[][], o: Any = {}): Any => ({
  _type: 'nlRow',
  align: 'top',
  hidden: false,
  columns: columns.map((items) => ({ _type: 'nlColumn', items })),
  ...o,
});
const rule = (): Any => ({ _type: 'nlRule', hidden: false });
const banner = (): Any => ({ _type: 'nlBanner', hidden: false, text: 'our new website is live! →', url: `${SITE}/` });
const header = (title: string, edition?: string): Any => ({ _type: 'nlHeader', hidden: false, title, ...(edition ? { edition } : {}) });
const partners = (...logos: [string, string, keyof typeof STARTER_IMAGES][]): Any => ({
  _type: 'nlPartners',
  hidden: false,
  logos: logos.map(([alt, url, key]) => ({ _type: 'nlLogo', image: picture(alt, key), url })),
});

const vip = [
  banner(),
  { _type: 'nlHero', hidden: false, title: 'VIPs of ceramic brussels', layout: 'over', image: picture('VIP guests on a Discovery Tour of the fair', 'vipHero') },
  row(
    [
      [headline('The latest exclusive news, straight to our VIPs, every month in your mailbox.')],
      [text(p('With this exclusive newsletter, be the first to hear our news. Every month, and sometimes more often, discover the initiatives our partners have in store for you, what’s new in our programme, and your upcoming VIP events.', 'italic'))],
    ],
    { align: 'middle' },
  ),
  rule(),
  row(
    [
      [
        label('Your exclusive VIP access'),
        text(p(`As a VIP guest, you have exclusive access to the [VIP](${SITE}/vip/) section of our website, where you’ll find all the details about the VIP lounge, our programme of events and the benefits reserved for you.`, 'dropcap')),
      ],
      [{ _type: 'nlVipCode', label: 'Your VIP code:' }],
    ],
    { align: 'middle' },
  ),
  rule(),
  row([
    [
      label('Your VIP rendez-vous'),
      subtitle('Discovery Tours by Puilaetco'),
      text(p('Main partner of the fair since its very first edition, Puilaetco offers our VIP guests the Discovery Tours: guided walks through the aisles of the fair, led by specialised guides and equipped with audio headsets, to explore the diversity of this fourth edition. Designed as exploratory journeys, the tours offer a unique way to experience the galleries’ presentations and the fair’s programme.', 'dropcap')),
      button('book your\nDiscovery Tour\n→ here ←', `${SITE}/vip/programme/`),
      image('Discovery Tours by Puilaetco', 'discoveryTours'),
    ],
    [
      card(
        'Practical info',
        [
          ['when', 'every afternoon from 20 to 24 January'],
          ['duration', '40 minutes, with audio headsets'],
          ['group size', 'up to 20 people per tour'],
          ['languages', 'English, French and Dutch'],
          ['meeting point', 'hall C, Puilaetco desk'],
        ],
        'free, upon registration',
      ),
    ],
  ]),
  rule(),
  row([
    [image('A bedroom at The Hoxton, Brussels (photo: The Hoxton)', 'hoxton')],
    [
      label('Tailored for you'),
      subtitle('The Hoxton'),
      text(p('Set just above the Botanical Gardens and a short walk from Brussels’ historic centre, **The Hoxton is our new hotel partner** — a design-led address with bold, 70s-inspired interiors and sweeping views over the city skyline. Beyond its rooms, it’s also a lively meeting point, from Cantina Valentina’s Peruvian-inspired plates to Tope’s rooftop terrace.', 'dropcap')),
    ],
  ]),
  row([
    [
      {
        _type: 'nlOffer',
        title: 'special rate',
        body: [
          p('As VIP, enjoy an exclusive offer and stay at The Hoxton for **€165 for single occupancy or €185 for double occupancy** on all rooms (cosy, roomy and biggy), fixed price, breakfast included. Your booking code is on the hotel deal page (first come first served!).'),
          p('Valid for stays between 18 and 25 January 2027.', 'italic'),
        ],
        button: { label: 'select your dates\n& book your stay\n→ here ←', url: `${SITE}/vip/hotel-deal/`, style: 'oval' },
      },
    ],
    [
      label('Memo'),
      text(
        p('**_● The final list of participating galleries for ceramic brussels has been revealed!_**'),
        p('On the programme: 65 exhibitors, 17 countries, 150 artists and a unique selection of artworks.'),
      ),
      button('discover the full list\nof exhibitors → here ←', `${SITE}/exhibitors/`, 'outline'),
      image('Janis Löhrer, ceramic rose, Galerie Judith Andreae', 'lohrer'),
    ],
  ]),
  rule(),
  row([
    [image('Anastasia Bay, ceramic vase, Sorry We’re Closed', 'bay')],
    [
      label('Programme'),
      subtitle('what’s new this year?'),
      text(p('For our 4th edition, we’re sparing no effort. Here’s what you can expect:')),
      list(
        'A VIP lounge with aperitivos, artist meet-ups, and networking opportunities',
        '15+ talks and after-talks conversation in our VIP lounge',
        'Special evenings and networking meetings',
      ),
    ],
  ]),
  partners(
    ['Main partner: Puilaetco, a Quintet private bank', `${SITE}/partners/`, 'puilaetcoBlack'],
    ['Logistics partner: Embelco', `${SITE}/partners/event/`, 'embelcoBlack'],
  ),
];

const monthly = [
  header('ceramic brussels monthly', 'November edition'),
  row([
    [
      label('Agenda'),
      text(p('This month, we take you into the studio of Marion Verboom, who opens the doors to her world. We also introduce Anaïs Sandra Carion, Managing Director of MAD, the Fashion and Design Centre in Brussels, as well as the International Academy of Ceramics (IAC), whose 75th anniversary we will celebrate at the fair in 2027. Not forgetting our news and cultural picks, as well as a new section that will keep you posted on the preparations for ceramic basel.', 'italic')),
    ],
    [image('A visitor looks at a large ceramic wall work (photo: Bureau Rouge)', 'wallWork')],
  ]),
  rule(),
  row([
    [
      label('Main focus'),
      subtitle('interview with Marion Verboom'),
      text(p('She is French, a sculptor, and works with clay, glass and many other materials… and above all, she will be the guest of honour of ceramic brussels 2027: Marion Verboom.', 'dropcap')),
    ],
    [text(p('She opened the doors of her studio to talk to us about her creative process, the place of clay and drawing in her work, and the exhibition she is preparing for Tour & Taxis next January, in collaboration with Galerie Lelong Paris.'))],
  ]),
  row([[image('Video: Marion Verboom, guest of honour 2027', 'verboomVideo')]]),
  row([
    [
      label('People'),
      subtitle('meet Anaïs Sandra Carion, CEO of MAD Brussels'),
      image('Anaïs Sandra Carion at MAD Brussels (photo: Bureau Rouge)', 'carion'),
      text(p('Anaïs Sandra Carion has worked closely with ceramic brussels since its earliest days. With her sharp eye on the contemporary scene and her drive to break down boundaries between disciplines, she weaves original connections each year between ceramics, design, and Brussels’ creative scene. This year, the MAD team is going even further, reimagining our brand-new VIP lounge: a space for meeting and exchange bringing together a carefully curated selection of creations by Belgian designers, through sensory experiences that invite visitors to discover design in a whole new way.', 'dropcap')),
      button('learn more\nabout MAD Brussels\n→ here ←'),
    ],
    [
      label('Partner spotlight'),
      subtitle('IAC — International Academy of Ceramics'),
      text(
        p('In 2027, ceramic brussels will celebrate the 75th anniversary of the International Academy of Ceramics (IAC) with a special programme. On 22 January, two talks will focus in particular on the future of the Academy, followed by an exclusive gathering for its members invited to the fair.', 'dropcap'),
        p('Founded in 1952 and based at the Musée Ariana in Geneva, the IAC is a global organisation dedicated to ceramic art and culture. It brings together more than 1,200 members from 92 countries: artists, curators, collectors, museums and schools. Guided by the belief that clay is a universal material that connects people and cultures, the Academy fosters exchange between ceramic communities worldwide.'),
      ),
      button('discover IAC\n→ here ←'),
      image('Two visitors in front of ceramic works at ceramic brussels 2026 (photo: Geoffrey Fritsch)', 'iac'),
    ],
  ]),
  row(
    [
      [
        label('All eyes on Basel', true),
        subtitle('ceramic basel: next chapter'),
        text(p('As you may already know, the first edition of ceramic basel will take place from 15 to 20 June 2027. Built on a shared vision and a strong complementarity with ceramic brussels, the fair will bring together around 65 leading international galleries at the heart of the most influential week in the art world, united by one engagement: celebrating fire and māteria.', 'dropcap')),
      ],
      [
        text(p('The fair will unfold in two sections:')),
        box('fire ●', 'celebrating the arts of ceramics and glass'),
        box('māteria ■', 'devoted to matter in sculptural practice, from textile, stone and wood'),
        { ...button('read more\nabout ceramic basel\n→ here ←'), accent: true },
        text(p('→ The first round of applications for ceramic basel is now open.')),
        { ...button('apply → here ←', undefined, 'outline'), accent: true },
        image('Messe Basel seen from above (photo: Basel Tourismus)', 'messeAbove'),
      ],
    ],
  ),
  row([
    [
      label('In case you missed it'),
      text(
        p('**_● The final list of galleries taking part in ceramic brussels has been unveiled!_** On the programme: 65 exhibitors from 18 countries, more than 150 artists and 40% solo shows.'),
        p(`[see the full list **→ here ←**](${SITE}/exhibitors/)`),
      ),
      image('Nina Khemchyan, ceramic vessel, PM Gallery', 'khemchyan'),
    ],
    [
      label('Memento'),
      subtitle('what the team warmly recommends this month'),
      text(
        p('**→ Ceramics, Sensitive Bodies**'),
        p('The neck of a vase, its belly, its foot, its shoulders: these are the words used to describe a form shaped by the potter’s hand, as one would describe a human body… Bringing together 80 works from different periods and regions of the world, this exhibition, which marks the reopening of the MADD Bordeaux, highlights the unique relationship between the body and ceramic technique. Video archives complete the visit, taking us to the heart of the workshops.', 'dropcap'),
        p('MADD Bordeaux\nMusée des Arts Décoratifs et du Design\n→ 04.01.2027\nBordeaux, France'),
      ),
      button('discover\nthe exhibition\n→ here ←'),
    ],
  ]),
  partners(['Main partner: Puilaetco, a Quintet private bank. Logistics partner: Embelco', `${SITE}/partners/`, 'partnersMonthly']),
];

const galleries = [
  banner(),
  row([[image('Participating galleries 2027')]]),
  row(
    [
      [headline('We are happy to announce the participating galleries of ceramic brussels 2027!')],
      [text(p('After two rounds of applications and a rigorous selection process, we are proud to present 65 Belgian and international exhibitors of outstanding quality, showcasing more than 150 international artists and a remarkable selection of artworks.', 'italic'))],
    ],
    { align: 'middle' },
  ),
  row([
    [
      label('The 2027 edition in\na nutshell'),
      figures(['19%', 'Belgian galleries'], ['17', 'countries represented'], ['+150', 'international artists'], ['42%', 'solo shows']),
    ],
    [
      image('A visitor in front of the fair’s entrance wall', 'entranceWall'),
      figures(['58%', 'group shows']),
      text(p('a solo show by **Marion Verboom**,\nour 2027 guest of honour'), p('&'), p('a solo show by **Marie Pic**,\nwinner of the 2026 jury prize')),
    ],
  ]),
  row([
    [image('The fair hall at Tour & Taxis', 'fairHall')],
    [
      text(p('We can’t wait for you to discover the galleries and new talents, and experience the very best of contemporary ceramics in Brussels.')),
      label('Save the date'),
      text(p('**20–24 January 2027**\nTour & Taxis, Brussels', 'big')),
    ],
  ]),
  row([[button('→ discover ←\nthe participating\ngalleries', `${SITE}/exhibitors/`)]]),
  partners(['Main partner: Puilaetco, a Quintet private bank. Logistics partner: Embelco', `${SITE}/partners/`, 'partnersGalleries']),
];

const basel = [
  header('Destination Basel'),
  row([
    [text(p('After 3 widely acclaimed editions, ceramic brussels is taking a monumental leap forward. In June 2027, we are heading to Switzerland during the world’s most prestigious art week to launch a brand-new fair: **ceramic basel | celebrating fire & māteria.**', 'big'))],
    [image('Basel seen from the air (photo: Basel Tourismus)', 'baselAir')],
  ]),
  row([
    [
      label('June 2027'),
      text(
        p('**Every summer, Basel Art Week turns the city into the epicentre of the contemporary art market.** By launching ceramic basel during this key moment in the art calendar, we are taking the fair to an international level, offering galleries, artists and collectors an unparalleled global platform.', 'dropcap'),
        p('This new chapter also comes with a broader, ambitious perspective. **The fair’s inaugural edition will celebrate not only ceramics, but also glass, textile and, more broadly, the arts of fire and matter.** ceramic basel is conceived as a living manifesto that places artistic gesture, savoir-faire and material experimentation at the heart of the art market, while keeping the signature DNA and bold scenography of ceramic brussels.'),
      ),
    ],
    [image('Visitors arriving at Messe Basel (photo: Basel Tourismus)', 'messeVisitors')],
  ]),
  row([
    [
      label('What’s on'),
      text(p('Across 4,000 m2 at the iconic Messe and Congress Center Basel, ceramic basel will feature two main curated sections:', 'dropcap')),
      box('fire ●', 'dedicated to modern, contemporary & historical ceramics, glass, and the arts of fire'),
      box('māteria ■', 'open to all other forms of sculptural creation, from textile to bronze and wood'),
    ],
    [
      label('And also…'),
      text(
        p('ceramic basel | celebrating fire & māteria will also feature a rich cultural programme, including:'),
        p('↘ **a tribute —** conceived as a solo homage to a master artist whose work has significantly shaped art history and the practice of the arts of fire'),
        p('↘ **curated spaces & projects —** developed in close collaboration with leading international institutions and museums'),
        p('↘ **talks & conferences —** a vibrant platform for dialogue with artists, curators and experts.'),
      ),
    ],
  ]),
  row([
    [
      { ...card('Practical info', [
        ['dates', '15 to 20 June 2027\n(professionals & VIP previews on 15 & 16 June)'],
        ['venue', 'Messe & Congress Center (Hall 4)\nMesseplatz 21\nBasel, Switzerland'],
        ['programme', 'First announcements in November 2026'],
        ['accreditations', 'Professional requests in February 2027'],
      ]), filled: true },
    ],
    [
      headline('Stay tuned!'),
      text(p('Follow us on social media and stay tuned so you don’t miss a single update on this new adventure.')),
      button('more on ceramic basel’s\nnew website', 'https://www.ceramic-basel.com/', 'outline'),
    ],
  ]),
  row([[button('follow us\non Instagram\n→ here ←', 'https://www.instagram.com/ceramic.brussels/')]]),
];

const starter = (theme: string, title: string, description: string, value: Any) => ({
  theme,
  title,
  description,
  value: { theme, language: 'en', ...keyed(value) } as Any,
});

export const STARTERS = [
  starter('vip', 'VIPs of ceramic', 'Black: top photo, VIP code, rendez-vous, hotel offer, memo, programme.', {
    title: 'VIP news (EN)',
    subject: 'VIPs of ceramic brussels',
    previewText: 'The latest exclusive news, straight to our VIPs',
    sections: vip,
  }),
  starter('monthly', 'ceramic brussels monthly', 'White with the yellow title: agenda, focus, people, Basel, memento.', {
    title: 'Monthly (EN)',
    subject: 'ceramic brussels monthly',
    sections: monthly,
  }),
  starter('galleries', 'Participating galleries', 'White and yellow: announcement, key figures, save the date.', {
    title: 'Participating galleries (EN)',
    subject: 'Participating galleries 2027',
    sections: galleries,
  }),
  starter('basel', 'Destination Basel', 'White and ochre, with the ceramic basel footer.', {
    title: 'Destination Basel (EN)',
    subject: 'Destination Basel',
    sections: basel,
  }),
];
