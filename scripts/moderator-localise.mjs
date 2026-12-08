// Moves every programmeEvent's `moderator` from a plain string into the
// localised shape the schema has used since 2026-12-07 (Félicie: the
// moderator "does not allow translation"): the old text becomes `en`, and
// an empty French or Dutch falls back to it, as every localised field does.
//
//   node scripts/moderator-localise.mjs           dry run, lists the changes
//   node scripts/moderator-localise.mjs --apply   writes them, one transaction
//
// Drafts are converted too, so an open draft does not show "invalid value".
// Safe to re-run: a moderator that is already an object is left alone.
// Run it only once the code that reads both shapes is deployed
// (`localisedOrPlain` in src/lib/queries.ts).
import fs from 'node:fs';
import { createClient } from '@sanity/client';

function readEnv() {
  const out = {};
  if (!fs.existsSync('.env')) return out;
  for (const line of fs.readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (m) out[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return out;
}
const env = { ...readEnv(), ...process.env };

const apply = process.argv.includes('--apply');
const client = createClient({
  projectId: env.PUBLIC_SANITY_PROJECT_ID,
  dataset: env.PUBLIC_SANITY_DATASET,
  token: env.SANITY_API_WRITE_TOKEN,
  apiVersion: '2024-01-01',
  useCdn: false,
  perspective: 'raw',
});

const docs = await client.fetch(
  `*[_type == "programmeEvent" && defined(moderator) && moderator == string(moderator)]{ _id, moderator }`,
);
console.log(`${docs.length} event(s) with a plain-string moderator`);
for (const d of docs) console.log(`  ${d._id}: ${d.moderator}`);
if (!apply) {
  console.log('\nDry run. Add --apply to write.');
  process.exit(0);
}
const tx = client.transaction();
for (const d of docs) tx.patch(d._id, (p) => p.set({ moderator: { _type: 'localeString', en: d.moderator } }));
const res = await tx.commit({ visibility: 'sync' });
console.log(`Written, transaction ${res.transactionId}`);
