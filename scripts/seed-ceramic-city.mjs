#!/usr/bin/env node
/**
 * Ceramic and the city (programme hub, Léonie's Figma frames of 2026-12-18):
 * the tab's page and its venues, as the frames draw them, so the page has
 * something to show the day it is built.
 *
 *   page-programme-ceramic-and-the-city
 *       lead, dates, and the "about" stack: "unity makes strength" (text in
 *       two columns), "a collective sounding board" (text beside a picture,
 *       the three ambitions as ↘ lines), "a cartography of freedom"
 *   cityVenue-<slug> x 12
 *       name, postcode, order (the frame's rows, read across), kind where
 *       the name says it, and the exhibitions the frames fill in: KULT XL,
 *       Galerie La Patinoire Royale Bach and Spazio Nobile's two
 *
 * Léonie: "we will fill in the text for each venue when you will be done
 * building the page structure". So the other eight venues are names and
 * postcodes only, no kind is guessed where the name does not say it, and no
 * website or vernissage address is invented - those buttons appear once an
 * editor fills the field.
 *
 * The pictures are the frames' own, passed as files (the Figma export is not
 * kept in the repo): --images=<dir> holding rocky.png, futamura.png,
 * silva.png, liu.png and about.png.
 *
 * Nothing on main reads either type until the code is merged: main's
 * programme hub draws only its own tabs, and the Studio there has no
 * cityVenue type. Ids are deterministic; an existing document is left alone
 * unless --force.
 *
 *   node scripts/seed-ceramic-city.mjs --images=<dir>             plan
 *   node scripts/seed-ceramic-city.mjs --images=<dir> --apply     write, published
 *   --drafts       write drafts.<id> instead
 *   --force        overwrite documents that exist
 */
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@sanity/client';

const APPLY = process.argv.includes('--apply');
const DRAFTS = process.argv.includes('--drafts');
const FORCE = process.argv.includes('--force');
const IMAGES = process.argv.find((a) => a.startsWith('--images='))?.slice(9);
if (!IMAGES) throw new Error('--images=<dir> is required');

const env = Object.fromEntries(
  fs
    .readFileSync('.env', 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
);
if (APPLY && !env.SANITY_API_WRITE_TOKEN) throw new Error('no SANITY_API_WRITE_TOKEN in .env');
const client = createClient({
  projectId: env.PUBLIC_SANITY_PROJECT_ID || '5hqzhin7',
  dataset: env.PUBLIC_SANITY_DATASET || 'production',
  token: env.SANITY_API_WRITE_TOKEN,
  apiVersion: '2024-01-01',
  useCdn: false,
  perspective: 'raw',
});

/* ------------------------------------------------------------ helpers */

const ls = (en) => ({ _type: 'localeString', en });
const lt = (en) => ({ _type: 'localeText', en });
let n = 0;
const key = (p) => `${p}${(n++).toString(36)}`;
const span = (p) =>
  typeof p === 'string'
    ? { _key: key('s'), _type: 'span', marks: [], text: p }
    : { _key: key('s'), _type: 'span', marks: p.marks ?? [], text: p.text };
const block = (parts, extra = {}) => ({
  _key: key('b'),
  _type: 'block',
  style: 'normal',
  markDefs: [],
  children: (Array.isArray(parts) ? parts : [parts]).map(span),
  ...extra,
});
/** A ↘ line: the bold phrase, then the rest (Sections.astro draws the arrow). */
const ambition = (bold, rest) => block([{ text: bold, marks: ['strong'] }, rest], { listItem: 'bullet', level: 1 });

const uploads = {};
const figure = (file, alt) => {
  const p = path.join(IMAGES, file);
  if (!fs.existsSync(p)) throw new Error(`missing ${p}`);
  uploads[file] = p;
  return { _type: 'figure', file, alt };
};

/* ---------------------------------------------------------------- page */

const page = {
  _id: 'page-programme-ceramic-and-the-city',
  _type: 'page',
  title: ls('ceramic and the city'),
  section: 'programme',
  slug: {
    en: { _type: 'slug', current: 'ceramic-and-the-city' },
    fr: { _type: 'slug', current: 'ceramic-and-the-city' },
    nl: { _type: 'slug', current: 'ceramic-and-the-city' },
  },
  order: 50,
  intro: lt(
    'Throughout the week of the 4th edition of ceramic brussels, around fifteen Brussels-based galleries, art centres, collectives, and hybrid spaces will simultaneously open their doors to contemporary creation.',
  ),
  dates: ls('18—24 January 2027'),
  sections: [
    {
      _key: key('c'),
      _type: 'contentSection',
      layout: 'full',
      heading: ls('unity makes strength'),
      body: {
        _type: 'localeBlock',
        en: [
          block(
            'More than a commercial event, ceramic brussels has established itself since 2024 as a committed and proactive fair, resolutely dedicated to revaluing ceramic practice within the field of contemporary art. ceramic and the city follows directly in the footsteps of initiatives already undertaken to this end, such as the creation of the ceramic art prize, designed to support and encompass the broadest possible spectrum of current artistic creation.',
          ),
          block(
            'This inaugural edition thus lays the groundwork for an ambitious expansion in the years to come. Destined to grow and reinvent itself each year, ceramic and the city aims to develop cross-programming with Brussels’ major museums and institutions, establish a dedicated open-studio day for artists, and multiply evening events and gatherings between international professionals and local stakeholders. The trail also seeks to initiate dialogues with cultural players from other European capitals and countries through exhibitions and creative events across the city.',
          ),
        ],
      },
    },
    {
      _key: key('c'),
      _type: 'imageTextSection',
      imageSide: 'right',
      heading: ls('a collective sounding board'),
      image: figure('about.png', 'A visitor drawing in front of a display of ceramic pieces'),
      body: {
        _type: 'localeBlock',
        en: [
          block(
            'Coordinated by the fair’s team to act as a sounding board for local initiatives, ceramic and the city is driven on the ground by the very spaces that bring it to life. True to the national motto “Unity makes strength”, this free trail open to all rests on three core ambitions:',
          ),
          ambition(
            'establishing Brussels as a capital of contemporary creation,',
            ' by showcasing the density, singularity, and boldness of its artistic fabric',
          ),
          ambition(
            'democratising access to this age-old medium,',
            ' by inviting a broad and curious audience to step inside art spaces without financial barriers',
          ),
          ambition(
            'uniting the local scene,',
            ' by forging lasting bridges between established institutions, galleries, collectives, and emerging spaces',
          ),
        ],
      },
    },
    {
      _key: key('c'),
      _type: 'contentSection',
      layout: 'full',
      heading: ls('a cartography of freedom'),
      body: {
        _type: 'localeBlock',
        en: [
          block(
            'ceramic and the city champions spontaneity, diversity, and artistic independence. Each participating venue retains complete curatorial freedom: leaving full scope for a wealth of sensibilities and a wide range of artistic expressions.',
          ),
          block(
            'In the practice of contemporary visual artists, ceramics no longer exists in isolation. It enters into constant dialogue with other media — sculpture, installation, painting, textiles, or video — to push the boundaries of the material, challenge conventional exhibition formats, and invent new visual narratives.',
          ),
          block(
            'This first edition maps out a living landscape of contemporary creation across all corners of the capital. By exploring these addresses scattered throughout the city, visitors extend the fair experience up close to the artworks, within the intimacy of studios, the vibrancy of exhibition spaces, and the spontaneity of civic or artistic initiatives. This urban network reveals the vitality of an uninhibited scene that rejects compartmentalisation and turns the city into a shared field of experimentation.',
          ),
        ],
      },
    },
  ],
};

/* -------------------------------------------------------------- venues */

const show = (x) => ({ _key: key('x'), _type: 'cityExhibition', ...x });

/** The frame's rows, read across: left then right. */
const VENUES = [
  { slug: 'refraktr', name: 'REFRAKTR', postcode: '1000' },
  { slug: 'stems-gallery', name: 'Stems Gallery', postcode: '1050', kind: 'gallery' },
  {
    slug: 'kult-xl',
    name: 'KULT XL',
    postcode: '1050',
    exhibitions: [
      show({
        address: '23 rue Wiertz — Ixelles',
        title: ls('The Rocky Horror Pottery Show'),
        hours: lt('Vernissage tue. 18—21:00\nThu. → sun. 11—19:00'),
        image: figure('rocky.png', 'The Rocky Horror Pottery Show'),
        description: lt(
          'Humanity has always invented monsters, to give shape to what it cannot understand, to tame fear and to draw the outlines of what it calls human. For this second edition of their curatorial project, ceramicists Antoine Moulinard and Emily Orta explore the monster as a space of metamorphosis, hybridity and freedom. Clay, which for millennia has given form to idols, chimeras and gargoyles, lends itself to every transformation and every extravagance.\n\nThe exhibition brings together contemporary ceramic sculptors whose creatures mutate, seduce, unsettle and amuse, turning strangeness into creative power. Far from celebrating horror, it celebrates the tenderness of the strange, and the beauty that so often emerges where norms begin to waver. Led by artists and presented as part of ceramic and the city, it offers an independent and joyful counterpoint to the fair.\n\nThe curators will be on hand to welcome you and to tell the story of this community of creatures.',
        ),
      }),
    ],
  },
  {
    slug: 'galerie-la-patinoire-royale-bach',
    name: 'Galerie La Patinoire Royale Bach',
    postcode: '1060',
    kind: 'gallery',
    exhibitions: [
      show({
        address: '15 rue Veydt — Saint-Gilles',
        artist: 'Yoshimi Futamura',
        hours: lt('Tue. → sat. 11—13:00, 14—18:00'),
        image: figure('futamura.png', 'Two ceramic works by Yoshimi Futamura'),
        description: lt(
          'Yoshimi Futamura was born in 1959 in Nagoya, Japan. Between 1979 and 1981, she studied ceramics at the School of Ceramic Art in Seto. She moved to Paris in 1986 and opened her studio there in 2010. Her sculptural forms reflect nature and are imbued with a living essence. Yoshimi Futamura works with a mixture of clay, stoneware, fired porcelain and raw granulated porcelain to create rounded, collapsing forms that appear at once botanical and geological. The artist seems to have captured, in a suspended moment, the remains of a vast lava flow which, on contact with air or water, took on these almost supernatural proportions. Futamura creates her ceramics in the purest tradition of the great Japanese masters, embracing all the possibilities inherent in this ancient art.',
        ),
      }),
    ],
  },
  { slug: 'jonathan-f-kugel-galerie-fontana', name: 'Jonathan F. Kugel & Galerie Fontana', postcode: '1000', kind: 'gallery' },
  { slug: 'muo-centre-d-art', name: 'MUO — Centre d’art', postcode: '1000', kind: 'institution' },
  { slug: 'galerie-la-forest-divonne', name: 'Galerie La Forest Divonne', postcode: '1000', kind: 'gallery' },
  { slug: 'sinapongo', name: 'Sinapongo', postcode: '1000' },
  { slug: 'ma-art-space', name: 'MA Art Space', postcode: '1060' },
  { slug: 'thierry-boutemy', name: 'Thierry Boutemy', postcode: '1180' },
  {
    slug: 'spazio-nobile',
    name: 'Spazio Nobile',
    postcode: '1050',
    kind: 'gallery',
    exhibitions: [
      show({
        address: 'STUDIOLO — 169 rue Franz Merjay, Saint-Gilles',
        artist: 'Bela Silva',
        title: ls('Mythologies of Being'),
        hours: lt('Tue. → sat. 11—18:00'),
        image: figure('silva.png', 'Two ceramic vases by Bela Silva'),
        description: lt(
          'A multidisciplinary Portuguese artist, Bela Silva works across ceramics, sculpture, painting and drawing. Nourished by Mediterranean mythologies, the decorative arts and an intimate observation of the natural world, her practice gives rise to expressive forms in which vibrant colour and ornament become a living material. Represented by Spazio Nobile, she draws on travel, mythology, craft traditions and the observation of nature, transforming them into expressive forms where colour and ornament take centre stage. Her works set cultural heritage in dialogue with contemporary creation, through a free and poetic approach to material. To mark the release of her new monograph, published jointly by Flammarion and Spazio Nobile, the book will be showcased in the window of Spazio Nobile Studiolo, opposite the main gallery. Richly illustrated, it offers an immersion into the artist’s vibrant world through a selection of major works, from ceramics and sculpture to paintings, drawings and collages. It brings together essays by leading figures in contemporary art and applied arts: Lise Coirier, Glenn Adamson, Pierre Passebon, Jacques Grange and Christian Larsen. The publication comes with an exclusive cover whose edges are painted by the artist herself, making the book an art object in its own right.',
        ),
      }),
      show({
        address: 'GALLERY — 142 rue Franz Merjay, Saint-Gilles',
        artist: 'Liu Chien-Kuang',
        title: ls('Ethereal Geology'),
        hours: lt('Tue. → sat. 11—18:00'),
        image: figure('liu.png', 'Two green glass pieces by Liu Chien-Kuang'),
        description: lt(
          'Born in Taiwan and based in Sweden, Liu Chien-Kuang explores glass as a material that carries memory and history. He combines traditional glassblowing techniques with research into texture, colour and mineral forms. Inspired in particular by the subtle shades of Taiwanese jade, his sculptures evoke landscapes shaped by time. Drawing on both East Asian cultures and European craftsmanship, he examines the links between place, identity and heritage. His contemporary approach to glass, closely tied to the fire arts, strikes us as particularly relevant to the trail.',
        ),
      }),
    ],
  },
  { slug: 'rsvp-gallery', name: 'R.S.V.P. GALLERY', postcode: '1030', kind: 'gallery' },
];

/* ----------------------------------------------------------------- run */

const edition = await client.fetch(`*[_type == "edition" && isCurrent == true] | order(year desc)[0]{_id, year}`);
if (!edition) throw new Error('no current edition');
console.log(`current edition: ${edition.year} (${edition._id})`);

const venueDocs = VENUES.map((v, i) => ({
  _id: `cityVenue-${v.slug}`,
  _type: 'cityVenue',
  name: v.name,
  postcode: v.postcode,
  ...(v.kind ? { kind: v.kind } : {}),
  edition: { _type: 'reference', _ref: edition._id },
  order: (i + 1) * 10,
  exhibitions: v.exhibitions ?? [],
}));
const docs = [page, ...venueDocs];

const ids = docs.flatMap((d) => [d._id, `drafts.${d._id}`]);
const existing = new Set(await client.fetch(`*[_id in $ids]._id`, { ids }));
for (const d of docs) {
  const there = [d._id, `drafts.${d._id}`].filter((id) => existing.has(id));
  console.log(`${there.length ? (FORCE ? 'overwrite' : 'skip     ') : 'create   '} ${d._id}${there.length ? `  (has ${there.join(', ')})` : ''}`);
}
const missingKind = venueDocs.filter((v) => !v.kind).map((v) => v.name);
console.log(`\nno kind set (the editors' to choose): ${missingKind.join(', ')}`);
console.log(`pictures: ${Object.keys(uploads).join(', ')}`);
if (!APPLY) {
  console.log('\nplan only - add --apply to write');
  process.exit(0);
}

/* Upload each picture once and swap the file name for the asset. */
const assetOf = {};
for (const [file, p] of Object.entries(uploads)) {
  const asset = await client.assets.upload('image', fs.createReadStream(p), { filename: `ceramic-and-the-city-${file}` });
  assetOf[file] = asset._id;
  console.log(`uploaded ${file} -> ${asset._id}`);
}
const resolve = (value) => {
  if (Array.isArray(value)) return value.map(resolve);
  if (value && typeof value === 'object') {
    if (value._type === 'figure' && value.file) {
      const { file, ...rest } = value;
      return { ...rest, asset: { _type: 'reference', _ref: assetOf[file] } };
    }
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v)]));
  }
  return value;
};

const tx = client.transaction();
let written = 0;
for (const d of docs) {
  if (!FORCE && (existing.has(d._id) || existing.has(`drafts.${d._id}`))) continue;
  tx.createOrReplace(resolve({ ...d, _id: DRAFTS ? `drafts.${d._id}` : d._id }));
  written++;
}
if (!written) {
  console.log('nothing to write');
  process.exit(0);
}
const result = await tx.commit();
console.log(`\nwrote ${written} document(s), transaction ${result.transactionId}`);
