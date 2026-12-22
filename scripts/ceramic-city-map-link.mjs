/**
 * Fills the "Map link" of the ceramic and the city page with the Google map
 * Léonie sent on 2026-12-21. Leaves a link the team has set alone.
 *
 *   node scripts/ceramic-city-map-link.mjs            plan, write nothing
 *   node scripts/ceramic-city-map-link.mjs --apply    write
 */
import { createClient } from '@sanity/client';
process.loadEnvFile('.env');
const MAP =
  'https://www.google.com/maps/d/u/0/viewer?mid=1yhBvwawzZFnEcgvsVVjVNpz9rBhc0HY&ll=50.84142436182861%2C4.362013949999994&z=13';
const id = 'page-programme-ceramic-and-the-city';
const client = createClient({
  projectId: process.env.PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.PUBLIC_SANITY_DATASET,
  token: process.env.SANITY_API_WRITE_TOKEN,
  apiVersion: '2024-01-01',
  useCdn: false,
});
const docs = await client.fetch('*[_id in [$id, "drafts." + $id]]{_id, mapUrl}', { id });
console.log(docs);
if (process.argv.includes('--apply')) {
  let tx = client.transaction();
  for (const d of docs) tx = tx.patch(d._id, (p) => p.setIfMissing({ mapUrl: MAP }));
  console.log('written', (await tx.commit()).transactionId);
}
