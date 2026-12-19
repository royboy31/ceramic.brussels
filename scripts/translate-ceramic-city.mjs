#!/usr/bin/env node
/**
 * Ceramic and the city: the French and Dutch of what seed-ceramic-city.mjs
 * wrote in English (the page's lead, dates and "about" stack, and the four
 * exhibitions the Figma frames fill in).
 *
 * Kept in English, as everywhere on the site: "ceramic brussels",
 * "ceramic and the city", "ceramic art prize". Exhibition titles are the
 * artists' and stay as given (an empty translation falls back to English).
 * Dutch addresses the reader with "u", as the site's strings do.
 *
 * Only sets a language that is empty, so an editor's own translation is
 * never overwritten; each patch is tied to the revision it read.
 *
 *   node scripts/translate-ceramic-city.mjs           plan
 *   node scripts/translate-ceramic-city.mjs --apply   write (published documents)
 */
import fs from 'node:fs';
import { createClient } from '@sanity/client';

const APPLY = process.argv.includes('--apply');
const env = Object.fromEntries(
  fs
    .readFileSync('.env', 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
);
const client = createClient({
  projectId: env.PUBLIC_SANITY_PROJECT_ID || '5hqzhin7',
  dataset: env.PUBLIC_SANITY_DATASET || 'production',
  token: env.SANITY_API_WRITE_TOKEN,
  apiVersion: '2024-01-01',
  useCdn: false,
  perspective: 'raw',
});

/* ------------------------------------------------------------ helpers */

let n = 0;
const key = (p) => `${p}${(n++).toString(36)}t`;
const para = (text) => ({
  _key: key('b'),
  _type: 'block',
  style: 'normal',
  markDefs: [],
  children: [{ _key: key('s'), _type: 'span', marks: [], text }],
});
const bullet = (strong, rest) => ({
  _key: key('b'),
  _type: 'block',
  style: 'normal',
  listItem: 'bullet',
  level: 1,
  markDefs: [],
  children: [
    { _key: key('s'), _type: 'span', marks: ['strong'], text: strong },
    { _key: key('s'), _type: 'span', marks: [], text: rest },
  ],
});

/* --------------------------------------------------------------- texts */

// [document id, field path (to the locale object), { fr, nl }]
const T = [
  /* ---- the page ---- */
  ['page-programme-ceramic-and-the-city', 'title', { fr: 'ceramic and the city', nl: 'ceramic and the city' }],
  ['page-programme-ceramic-and-the-city', 'dates', { fr: '18—24 janvier 2027', nl: '18—24 januari 2027' }],
  [
    'page-programme-ceramic-and-the-city',
    'intro',
    {
      fr: 'Pendant toute la semaine de la 4e édition de ceramic brussels, une quinzaine de galeries, centres d’art, collectifs et lieux hybrides bruxellois ouvriront simultanément leurs portes à la création contemporaine.',
      nl: 'Tijdens de hele week van de 4de editie van ceramic brussels openen een vijftiental Brusselse galerieën, kunstcentra, collectieven en hybride ruimtes tegelijk hun deuren voor hedendaagse creatie.',
    },
  ],
  ['page-programme-ceramic-and-the-city', 'sections[_key=="c0"].heading', { fr: 'l’union fait la force', nl: 'eendracht maakt macht' }],
  [
    'page-programme-ceramic-and-the-city',
    'sections[_key=="c0"].body',
    {
      fr: [
        para(
          'Plus qu’un événement commercial, ceramic brussels s’est imposée depuis 2024 comme une foire engagée et proactive, résolument consacrée à la revalorisation de la pratique céramique dans le champ de l’art contemporain. ceramic and the city s’inscrit dans le prolongement direct des initiatives déjà menées en ce sens, comme la création du ceramic art prize, pensé pour soutenir et embrasser le spectre le plus large possible de la création artistique actuelle.',
        ),
        para(
          'Cette édition inaugurale pose ainsi les jalons d’un développement ambitieux pour les années à venir. Appelé à grandir et à se réinventer chaque année, ceramic and the city entend développer une programmation croisée avec les grands musées et institutions bruxellois, instaurer une journée portes ouvertes consacrée aux ateliers d’artistes, et multiplier les soirées et les rencontres entre professionnels internationaux et acteurs locaux. Le parcours ambitionne également d’amorcer un dialogue avec des acteurs culturels d’autres capitales et pays européens, à travers des expositions et des événements créatifs dans toute la ville.',
        ),
      ],
      nl: [
        para(
          'Meer dan een commercieel evenement: ceramic brussels heeft zich sinds 2024 opgeworpen als een geëngageerde en proactieve beurs, die zich resoluut inzet om de keramische praktijk binnen de hedendaagse kunst te herwaarderen. ceramic and the city ligt in het directe verlengde van de initiatieven die daartoe al werden genomen, zoals de oprichting van de ceramic art prize, bedoeld om het breedst mogelijke spectrum van de huidige artistieke creatie te ondersteunen en te omvatten.',
        ),
        para(
          'Deze eerste editie legt zo de basis voor een ambitieuze uitbreiding in de komende jaren. ceramic and the city wil elk jaar groeien en zichzelf heruitvinden, en streeft naar een gekruiste programmering met de grote Brusselse musea en instellingen, een eigen open-atelierdag voor kunstenaars, en meer avondevenementen en ontmoetingen tussen internationale professionals en lokale spelers. Het parcours wil ook de dialoog aangaan met culturele actoren uit andere Europese hoofdsteden en landen, via tentoonstellingen en creatieve evenementen in de hele stad.',
        ),
      ],
    },
  ],
  ['page-programme-ceramic-and-the-city', 'sections[_key=="c5"].heading', { fr: 'une caisse de résonance collective', nl: 'een collectieve klankkast' }],
  [
    'page-programme-ceramic-and-the-city',
    'sections[_key=="c5"].body',
    {
      fr: [
        para(
          'Coordonné par l’équipe de la foire pour servir de caisse de résonance aux initiatives locales, ceramic and the city est porté sur le terrain par les lieux mêmes qui le font vivre. Fidèle à la devise nationale « L’union fait la force », ce parcours gratuit et ouvert à toutes et tous repose sur trois ambitions majeures :',
        ),
        bullet('affirmer Bruxelles comme capitale de la création contemporaine,', ' en mettant en lumière la densité, la singularité et l’audace de son tissu artistique'),
        bullet('démocratiser l’accès à ce médium millénaire,', ' en invitant un public large et curieux à franchir les portes des lieux d’art sans barrière financière'),
        bullet('fédérer la scène locale,', ' en jetant des ponts durables entre institutions établies, galeries, collectifs et lieux émergents'),
      ],
      nl: [
        para(
          'ceramic and the city wordt gecoördineerd door het team van de beurs als klankkast voor lokale initiatieven, en op het terrein gedragen door de ruimtes die het tot leven brengen. Trouw aan het nationale devies “Eendracht maakt macht” steunt dit gratis parcours, open voor iedereen, op drie kernambities:',
        ),
        bullet('Brussel op de kaart zetten als hoofdstad van de hedendaagse creatie,', ' door de dichtheid, de eigenheid en de durf van zijn artistieke weefsel te tonen'),
        bullet('de toegang tot dit eeuwenoude medium democratiseren,', ' door een breed en nieuwsgierig publiek uit te nodigen om zonder financiële drempels kunstruimtes binnen te stappen'),
        bullet('de lokale scène verenigen,', ' door duurzame bruggen te slaan tussen gevestigde instellingen, galerieën, collectieven en opkomende ruimtes'),
      ],
    },
  ],
  ['page-programme-ceramic-and-the-city', 'sections[_key=="ch"].heading', { fr: 'une cartographie de la liberté', nl: 'een cartografie van vrijheid' }],
  [
    'page-programme-ceramic-and-the-city',
    'sections[_key=="ch"].body',
    {
      fr: [
        para(
          'ceramic and the city défend la spontanéité, la diversité et l’indépendance artistique. Chaque lieu participant conserve une entière liberté curatoriale, laissant toute sa place à une multitude de sensibilités et à une grande variété d’expressions artistiques.',
        ),
        para(
          'Dans la pratique des artistes plasticiens contemporains, la céramique n’existe plus de manière isolée. Elle dialogue en permanence avec d’autres médiums — sculpture, installation, peinture, textile ou vidéo — pour repousser les limites de la matière, bousculer les formats d’exposition conventionnels et inventer de nouveaux récits visuels.',
        ),
        para(
          'Cette première édition dessine un paysage vivant de la création contemporaine aux quatre coins de la capitale. En parcourant ces adresses disséminées dans la ville, le public prolonge l’expérience de la foire au plus près des œuvres, dans l’intimité des ateliers, l’effervescence des espaces d’exposition et la spontanéité des initiatives citoyennes ou artistiques. Ce réseau urbain révèle la vitalité d’une scène décomplexée, qui refuse le cloisonnement et fait de la ville un terrain d’expérimentation partagé.',
        ),
      ],
      nl: [
        para(
          'ceramic and the city kiest voor spontaniteit, diversiteit en artistieke onafhankelijkheid. Elke deelnemende locatie behoudt volledige curatoriële vrijheid, met alle ruimte voor een rijkdom aan gevoeligheden en een brede waaier aan artistieke uitdrukkingsvormen.',
        ),
        para(
          'In de praktijk van hedendaagse beeldend kunstenaars staat keramiek niet langer op zichzelf. Ze gaat voortdurend in dialoog met andere media — beeldhouwkunst, installatie, schilderkunst, textiel of video — om de grenzen van het materiaal te verleggen, conventionele tentoonstellingsvormen uit te dagen en nieuwe visuele verhalen te bedenken.',
        ),
        para(
          'Deze eerste editie brengt een levendig landschap van hedendaagse creatie in kaart, in alle hoeken van de hoofdstad. Wie deze over de stad verspreide adressen verkent, zet de beurservaring voort van dicht bij de werken: in de intimiteit van ateliers, de bruisende sfeer van tentoonstellingsruimtes en de spontaniteit van burger- of kunstenaarsinitiatieven. Dit stedelijke netwerk toont de vitaliteit van een ongeremde scène die hokjesdenken afwijst en van de stad een gedeeld experimenteerterrein maakt.',
        ),
      ],
    },
  ],

  /* ---- KULT XL ---- */
  [
    'cityVenue-kult-xl',
    'exhibitions[_key=="xo"].hours',
    { fr: 'Vernissage mar. 18—21:00\nJeu. → dim. 11—19:00', nl: 'Vernissage di. 18—21:00\nDo. → zo. 11—19:00' },
  ],
  [
    'cityVenue-kult-xl',
    'exhibitions[_key=="xo"].description',
    {
      fr: 'Depuis toujours, l’humanité invente des monstres, pour donner forme à ce qu’elle ne comprend pas, apprivoiser la peur et dessiner les contours de ce qu’elle appelle l’humain. Pour cette deuxième édition de leur projet curatorial, les céramistes Antoine Moulinard et Emily Orta explorent le monstre comme espace de métamorphose, d’hybridité et de liberté. L’argile, qui depuis des millénaires donne forme aux idoles, aux chimères et aux gargouilles, se prête à toutes les transformations et à toutes les extravagances.\n\nL’exposition réunit des sculpteurs céramistes contemporains dont les créatures mutent, séduisent, troublent et amusent, faisant de l’étrangeté une force créatrice. Loin de célébrer l’horreur, elle célèbre la tendresse de l’étrange, et la beauté qui surgit si souvent là où les normes commencent à vaciller. Portée par des artistes et présentée dans le cadre de ceramic and the city, elle offre un contrepoint indépendant et joyeux à la foire.\n\nLes commissaires seront présents pour vous accueillir et vous raconter l’histoire de cette communauté de créatures.',
      nl: 'De mens heeft altijd monsters bedacht, om vorm te geven aan wat hij niet begrijpt, om angst te temmen en om de contouren te tekenen van wat hij menselijk noemt. Voor deze tweede editie van hun curatoriële project verkennen de keramisten Antoine Moulinard en Emily Orta het monster als ruimte van metamorfose, hybriditeit en vrijheid. Klei, die al millennia vorm geeft aan idolen, chimaera’s en waterspuwers, leent zich tot elke transformatie en elke extravagantie.\n\nDe tentoonstelling brengt hedendaagse keramische beeldhouwers samen wier wezens muteren, verleiden, verontrusten en amuseren, en die vreemdheid omzetten in creatieve kracht. Ze is geen ode aan de horror, maar aan de tederheid van het vreemde, en aan de schoonheid die zo vaak opduikt waar normen beginnen te wankelen. Gedragen door kunstenaars en voorgesteld in het kader van ceramic and the city, biedt ze een onafhankelijk en vrolijk tegenwicht voor de beurs.\n\nDe curatoren zijn aanwezig om u te verwelkomen en u het verhaal van deze gemeenschap van wezens te vertellen.',
    },
  ],

  /* ---- Galerie La Patinoire Royale Bach ---- */
  [
    'cityVenue-galerie-la-patinoire-royale-bach',
    'exhibitions[_key=="xp"].hours',
    { fr: 'Mar. → sam. 11—13:00, 14—18:00', nl: 'Di. → za. 11—13:00, 14—18:00' },
  ],
  [
    'cityVenue-galerie-la-patinoire-royale-bach',
    'exhibitions[_key=="xp"].description',
    {
      fr: 'Yoshimi Futamura est née en 1959 à Nagoya, au Japon. De 1979 à 1981, elle étudie la céramique à l’École d’art céramique de Seto. Elle s’installe à Paris en 1986 et y ouvre son atelier en 2010. Ses formes sculpturales reflètent la nature et sont empreintes d’une essence vivante. Yoshimi Futamura travaille un mélange d’argile, de grès, de porcelaine cuite et de porcelaine crue granulée pour créer des formes arrondies et affaissées, à la fois botaniques et géologiques. L’artiste semble avoir saisi, dans un instant suspendu, les vestiges d’une vaste coulée de lave qui, au contact de l’air ou de l’eau, aurait pris ces proportions presque surnaturelles. Futamura crée ses céramiques dans la plus pure tradition des grands maîtres japonais, en embrassant toutes les possibilités inhérentes à cet art ancestral.',
      nl: 'Yoshimi Futamura werd in 1959 geboren in Nagoya, Japan. Van 1979 tot 1981 studeerde ze keramiek aan de School voor Keramische Kunst in Seto. In 1986 verhuisde ze naar Parijs, waar ze in 2010 haar atelier opende. Haar sculpturale vormen weerspiegelen de natuur en zijn doordrongen van een levende essentie. Yoshimi Futamura werkt met een mengeling van klei, steengoed, gebakken porselein en ruw gegranuleerd porselein om ronde, inzakkende vormen te creëren die tegelijk botanisch en geologisch ogen. De kunstenares lijkt in een opgeschort moment de resten te hebben gevat van een immense lavastroom die, in contact met lucht of water, deze haast bovennatuurlijke proporties aannam. Futamura maakt haar keramiek in de zuiverste traditie van de grote Japanse meesters en omarmt alle mogelijkheden die deze eeuwenoude kunst in zich draagt.',
    },
  ],

  /* ---- Spazio Nobile: Bela Silva ---- */
  ['cityVenue-spazio-nobile', 'exhibitions[_key=="xq"].hours', { fr: 'Mar. → sam. 11—18:00', nl: 'Di. → za. 11—18:00' }],
  [
    'cityVenue-spazio-nobile',
    'exhibitions[_key=="xq"].description',
    {
      fr: 'Artiste portugaise pluridisciplinaire, Bela Silva travaille la céramique, la sculpture, la peinture et le dessin. Nourrie des mythologies méditerranéennes, des arts décoratifs et d’une observation intime du monde naturel, sa pratique donne naissance à des formes expressives où la couleur vibrante et l’ornement deviennent une matière vivante. Représentée par Spazio Nobile, elle puise dans les voyages, la mythologie, les traditions artisanales et l’observation de la nature, qu’elle transforme en formes expressives où la couleur et l’ornement occupent le devant de la scène. Ses œuvres font dialoguer patrimoine culturel et création contemporaine, à travers une approche libre et poétique de la matière. À l’occasion de la sortie de sa nouvelle monographie, coéditée par Flammarion et Spazio Nobile, le livre sera présenté dans la vitrine du Spazio Nobile Studiolo, en face de la galerie principale. Richement illustré, il offre une immersion dans l’univers vibrant de l’artiste à travers une sélection d’œuvres majeures, de la céramique et de la sculpture aux peintures, dessins et collages. Il réunit des textes de figures majeures de l’art contemporain et des arts appliqués : Lise Coirier, Glenn Adamson, Pierre Passebon, Jacques Grange et Christian Larsen. La publication est dotée d’une couverture exclusive dont les tranches sont peintes par l’artiste elle-même, faisant du livre un objet d’art à part entière.',
      nl: 'Bela Silva is een multidisciplinaire Portugese kunstenares die werkt met keramiek, beeldhouwkunst, schilderkunst en tekenkunst. Gevoed door mediterrane mythologieën, de decoratieve kunsten en een intieme observatie van de natuur, brengt haar praktijk expressieve vormen voort waarin levendige kleur en ornament een levend materiaal worden. Ze wordt vertegenwoordigd door Spazio Nobile en put uit reizen, mythologie, ambachtelijke tradities en de observatie van de natuur, die ze omzet in expressieve vormen waarin kleur en ornament centraal staan. Haar werken brengen cultureel erfgoed in dialoog met hedendaagse creatie, via een vrije en poëtische benadering van het materiaal. Ter gelegenheid van haar nieuwe monografie, samen uitgegeven door Flammarion en Spazio Nobile, wordt het boek getoond in de etalage van Spazio Nobile Studiolo, tegenover de hoofdgalerie. Het rijk geïllustreerde boek dompelt de lezer onder in de levendige wereld van de kunstenares, via een selectie van belangrijke werken, van keramiek en beeldhouwwerk tot schilderijen, tekeningen en collages. Het bundelt essays van vooraanstaande figuren uit de hedendaagse en toegepaste kunst: Lise Coirier, Glenn Adamson, Pierre Passebon, Jacques Grange en Christian Larsen. De publicatie heeft een exclusieve cover waarvan de randen door de kunstenares zelf beschilderd zijn, wat van het boek een kunstobject op zich maakt.',
    },
  ],

  /* ---- Spazio Nobile: Liu Chien-Kuang ---- */
  ['cityVenue-spazio-nobile', 'exhibitions[_key=="xr"].hours', { fr: 'Mar. → sam. 11—18:00', nl: 'Di. → za. 11—18:00' }],
  [
    'cityVenue-spazio-nobile',
    'exhibitions[_key=="xr"].description',
    {
      fr: 'Né à Taïwan et installé en Suède, Liu Chien-Kuang explore le verre comme un matériau porteur de mémoire et d’histoire. Il associe les techniques traditionnelles du verre soufflé à une recherche sur la texture, la couleur et les formes minérales. Inspirées notamment par les nuances subtiles du jade taïwanais, ses sculptures évoquent des paysages façonnés par le temps. Puisant à la fois dans les cultures d’Asie de l’Est et dans le savoir-faire européen, il interroge les liens entre lieu, identité et patrimoine. Son approche contemporaine du verre, étroitement liée aux arts du feu, nous semble particulièrement pertinente pour le parcours.',
      nl: 'Liu Chien-Kuang, geboren in Taiwan en gevestigd in Zweden, benadert glas als een materiaal dat herinnering en geschiedenis in zich draagt. Hij combineert traditionele glasblaastechnieken met onderzoek naar textuur, kleur en minerale vormen. Zijn sculpturen, onder meer geïnspireerd door de subtiele tinten van Taiwanese jade, roepen landschappen op die door de tijd zijn gevormd. Vanuit zowel Oost-Aziatische culturen als Europees vakmanschap onderzoekt hij de banden tussen plek, identiteit en erfgoed. Zijn hedendaagse benadering van glas, nauw verbonden met de vuurkunsten, lijkt ons bijzonder relevant voor het parcours.',
    },
  ],
];

/* -------------------------------------------------------------- write */

const ids = [...new Set(T.map(([id]) => id))];
const docs = Object.fromEntries((await client.fetch('*[_id in $ids]', { ids })).map((d) => [d._id, d]));
const drafts = await client.fetch('*[_id in $ids]._id', { ids: ids.map((i) => `drafts.${i}`) });
if (drafts.length) console.log(`note: drafts exist for ${drafts.join(', ')} - they keep their own text until published`);

const get = (doc, path) => {
  let o = doc;
  for (const part of path.split('.')) {
    const m = part.match(/^(\w+)\[_key=="(\w+)"\]$/);
    o = m ? o?.[m[1]]?.find((x) => x._key === m[2]) : o?.[part];
  }
  return o;
};
const empty = (v) => v == null || (typeof v === 'string' ? !v.trim() : Array.isArray(v) && !v.length);

const tx = client.transaction();
let sets = 0;
for (const id of ids) {
  const doc = docs[id];
  if (!doc) throw new Error(`missing ${id}`);
  const set = {};
  for (const [, path, langs] of T.filter(([i]) => i === id)) {
    const loc = get(doc, path);
    if (!loc || empty(loc.en)) throw new Error(`${id} ${path}: no English to translate`);
    for (const [lang, value] of Object.entries(langs)) {
      if (!empty(loc[lang])) {
        console.log(`keep  ${id} ${path}.${lang} (already filled)`);
        continue;
      }
      set[`${path}.${lang}`] = value;
      console.log(`set   ${id} ${path}.${lang}`);
    }
  }
  if (Object.keys(set).length) {
    tx.patch(id, (p) => p.ifRevisionId(doc._rev).set(set));
    sets += Object.keys(set).length;
  }
}
console.log(`\n${sets} field(s) to set`);
if (!APPLY) console.log('plan only: --apply to write');
else if (sets) console.log('written, transaction', (await tx.commit()).transactionId);
