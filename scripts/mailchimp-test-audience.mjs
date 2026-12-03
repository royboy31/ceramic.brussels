#!/usr/bin/env node
/**
 * Makes (or tops up) the Mailchimp TEST audience the newsletter module sends
 * real "bulk" sends to, instead of the 12,6xx-strong "ceramic brussels" list.
 *
 *   MAILCHIMP_API_KEY=xxxx-us10 node scripts/mailchimp-test-audience.mjs
 *
 * - Copies the address, sender and permission reminder from the real
 *   audience (list 3a75644211), so the footer and From line look the same.
 * - Creates "TEST - ceramic brussels newsletter" once; a re-run finds it.
 * - Adds the addresses below as subscribed (no double opt-in mail).
 * - Sends nothing, and never touches the real audience except to read it.
 *
 * In the Studio's Preview & send pane the new audience shows in the list;
 * pick it there before "Send to N people".
 */
const KEY = process.env.MAILCHIMP_API_KEY;
if (!KEY || !/-us\d+$/.test(KEY)) {
  console.error('Set MAILCHIMP_API_KEY (ends in -usNN).');
  process.exit(1);
}
const DC = KEY.split('-').pop();
const API = `https://${DC}.api.mailchimp.com/3.0`;
const REAL = '3a75644211';
const NAME = 'TEST - ceramic brussels newsletter';
const ADDRESSES = ['hello@perelweb.be', 'kamindudushmantha@gmail.com'];

async function mc(path, init = {}) {
  const res = await fetch(API + path, {
    ...init,
    headers: { Authorization: `Basic ${Buffer.from(`x:${KEY}`).toString('base64')}`, 'Content-Type': 'application/json' },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path}: ${res.status} ${body.title ?? ''} ${body.detail ?? ''}`);
  return body;
}

const { lists } = await mc('/lists?count=100&fields=lists.id,lists.name,lists.stats.member_count');
let test = lists.find((l) => l.name === NAME);
if (test) {
  console.log(`Found ${NAME} (${test.id}).`);
} else {
  const real = await mc(`/lists/${REAL}?fields=contact,campaign_defaults,permission_reminder`);
  test = await mc('/lists', {
    method: 'POST',
    body: JSON.stringify({
      name: NAME,
      contact: real.contact,
      campaign_defaults: { ...real.campaign_defaults, subject: '' },
      permission_reminder: real.permission_reminder || 'You are on the ceramic brussels test list.',
      email_type_option: false,
    }),
  });
  console.log(`Created ${NAME} (${test.id}).`);
}

// VIPCODE merge field, so the VIP newsletter's *|VIPCODE|* has somewhere to come from.
const { merge_fields } = await mc(`/lists/${test.id}/merge-fields?count=100&fields=merge_fields.tag`);
if (!merge_fields.some((f) => f.tag === 'VIPCODE')) {
  await mc(`/lists/${test.id}/merge-fields`, { method: 'POST', body: JSON.stringify({ tag: 'VIPCODE', name: 'VIP code', type: 'text' }) });
  console.log('Added the VIPCODE field.');
}

for (const email of ADDRESSES) {
  const hash = (await import('node:crypto')).createHash('md5').update(email.toLowerCase()).digest('hex');
  await mc(`/lists/${test.id}/members/${hash}`, {
    method: 'PUT',
    body: JSON.stringify({ email_address: email, status_if_new: 'subscribed', status: 'subscribed', merge_fields: { VIPCODE: 'CB27-TEST-0000' } }),
  });
  console.log(`  ${email}: subscribed`);
}
const after = await mc(`/lists/${test.id}?fields=stats.member_count`);
console.log(`${NAME}: ${after.stats.member_count} contact(s). Nothing was sent.`);
