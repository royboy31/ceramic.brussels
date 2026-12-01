#!/usr/bin/env node
/**
 * Puts the pictures of Lilanga's four newsletters (Félicie's own, on
 * Mailchimp's servers) in the Sanity library and writes their asset ids to
 * src/newsletter/starterImages.ts, which the starters read by alt text.
 *
 *   node scripts/newsletter-starter-images.mjs            lists and downloads, writes nothing
 *   node scripts/newsletter-starter-images.mjs --write
 *
 * Only assets are created, no document is touched. Sanity names an asset by
 * its content, so a re-run finds the same ones. The galleries title GIF is
 * left out: 8.4 MB, downloaded by every reader.
 */
import fs from 'node:fs';
import { createClient } from '@sanity/client';

const write = process.argv.includes('--write');
const ROOT = new URL('..', import.meta.url);
const env = Object.fromEntries(
  fs
    .readFileSync(new URL('.env', ROOT), 'utf8')
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')]),
);

const CDN = 'https://mcusercontent.com/73ff2542d8372d84abeedd5a2/images';
/** A cut of one of Félicie's images, at its full size. */
const cut = (id, rect) => {
  const [, , w, h] = rect.split(',');
  return `https://dim.mcusercontent.com/cs/73ff2542d8372d84abeedd5a2/images/${id}.jpg?rect=${rect}&w=${w}&h=${h}&dpr=1`;
};

/** Key → address. The keys are the ones starters.ts uses. */
const IMAGES = {
  discoveryTours: cut('2c4b37a5-c62a-ec22-08de-7cafb8f359e1', '820,1005,410,305'),
  hoxton: cut('5982c86e-0e17-ad0a-7811-999bfb22abc6', '66,56,1152,867'),
  lohrer: cut('e495d48b-1f60-ccd9-e12d-14f0f430bd6b', '66,850,1152,500'),
  bay: cut('341399e7-a562-e23b-a8a1-58abb8f050f8', '64,0,1155,966'),
  puilaetcoBlack: `${CDN}/4614f924-13eb-5c74-9439-a74f4b374926.jpg`,
  embelcoBlack: `${CDN}/ca2c8971-d785-43ca-e8af-ac03be9c4423.jpg`,
  wallWork: cut('6218576f-5ff3-d76c-2c55-d2f3c723ea3d', '66,20,1151,768'),
  verboomVideo: 'https://cdn.sanity.io/images/5hqzhin7/production/d9d839c9d57f4fba60f9fee41d4a9bb51e6192dc-1666x1246.png?fm=jpg&q=85', // the original is a 2.5 MB PNG
  carion: cut('c1be7294-1d74-a3d7-b503-c3c6e84f2450', '66,426,1151,738'),
  iac: cut('555bcf68-9a6a-d1f0-8e9b-61c2fa820d2e', '68,1730,1150,696'),
  messeAbove: cut('7c0800a4-70f0-5bd2-10a4-3743375c8cb6', '66,644,1152,1101'),
  khemchyan: cut('cec81860-63cd-4fd1-f0ca-a1f58ebcfb74', '66,821,1150,863'),
  partnersMonthly: `${CDN}/4c5ab58f-766d-158f-0025-f764882efed5.jpg`,
  entranceWall: cut('022cbcd0-59fd-4351-7a29-de927187bddb', '66,0,1151,634'),
  fairHall: cut('d5db95db-c963-c808-93e3-e3c65e37c8a2', '66,254,1151,617'),
  partnersGalleries: `${CDN}/7c2d5576-0bf0-58c3-7b13-af0629b7cadb.jpg`,
  baselAir: `${CDN}/4abe643d-62eb-3c9d-388e-185a681db4fd.gif`,
  messeVisitors: cut('90fe7635-e833-54c9-1802-66d488fe814a', '66,76,1151,1261'),
};
/** Already in the library: the top photo, the site's own Discovery Tours shot. */
const EXISTING = { vipHero: 'image-c5590ea2f11810cf0950b0dd8a7334579fa9fb6a-670x447-webp' };

const client = createClient({
  projectId: '5hqzhin7',
  dataset: 'production',
  token: process.env.SANITY_API_WRITE_TOKEN ?? env.SANITY_API_WRITE_TOKEN,
  apiVersion: '2024-01-01',
  useCdn: false,
});

const ids = { ...EXISTING };
for (const [key, url] of Object.entries(IMAGES)) {
  const res = await fetch(url);
  const type = res.headers.get('content-type') ?? '';
  if (!res.ok || !type.startsWith('image/')) throw new Error(`${key}: ${res.status} ${type}`);
  const body = Buffer.from(await res.arrayBuffer());
  if (body.length > 4_000_000) throw new Error(`${key}: ${body.length} bytes is too much for an email`);
  if (!write) {
    console.log(`${key.padEnd(18)} ${type.padEnd(11)} ${Math.round(body.length / 1024)} KB`);
    continue;
  }
  const ext = type.split('/')[1].replace('jpeg', 'jpg');
  const asset = await client.assets.upload('image', body, { filename: `newsletter-${key}.${ext}`, contentType: type });
  ids[key] = asset._id;
  console.log(`${key.padEnd(18)} ${asset._id}`);
}

if (write) {
  const lines = Object.entries(ids).map(([k, id]) => `  ${k}: '${id}',`);
  fs.writeFileSync(
    new URL('src/newsletter/starterImages.ts', ROOT),
    `/** The starters' pictures in the Sanity library. Written by scripts/newsletter-starter-images.mjs. */\nexport const STARTER_IMAGES = {\n${lines.join('\n')}\n} as const;\n`,
  );
}
