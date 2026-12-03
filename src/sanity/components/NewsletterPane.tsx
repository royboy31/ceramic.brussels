import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Box, Button, Card, Checkbox, Dialog, Flex, Radio, Select, Spinner, Stack, Text, TextInput } from '@sanity/ui';
import { useClient, useCurrentUser } from 'sanity';
import { renderNewsletter, type TextSpec } from '../../newsletter/render';
import { knownPreviews, previewPictures, uploadPictures } from './newsletterPictures';

/** The audience made for trying sends (scripts/mailchimp-test-audience.mjs): any list named "TEST…". */
const isTestList = (name?: string) => /^\s*test/i.test(name ?? '');
import { patchNode } from '../../newsletter/patchPreview';

/**
 * The newsletter's preview in the Studio, open beside its form (defaultPanes
 * in sanity.config.ts): the email as it will arrive, at desktop or phone
 * width, following every edit, with the Mailchimp controls in a bar under it.
 *
 * The preview is rendered here, in the browser, by src/newsletter/render.ts
 * from what the form holds right now (the draft), and that exact HTML is
 * what a test or a send posts to /api/newsletters/mailchimp - there is no
 * second rendering anywhere that could disagree with what Félicie saw.
 *
 * Sending, in order: pick an audience (and a saved segment, if any), send a
 * test to yourself, then "Prepare" - which builds the campaign in Mailchimp
 * and answers with the number of people it would go to - and only then
 * "Send", behind a dialog that repeats that number. A real send needs the
 * changes published, so what went out is what the document says; every
 * test and send is written into the document's Mailchimp history with the
 * name of whoever did it. The server lets in Sanity administrators only.
 */

type Doc = Record<string, any>;
interface Props {
  document: { displayed: Doc; draft?: Doc | null; published?: Doc | null };
  documentId: string;
}
interface Audience {
  id: string;
  name: string;
  members: number | null;
  /** type: 'static' is a tag, 'saved' or 'fuzzy' a saved segment. */
  segments: { id: number; name: string; members: number; type?: string }[];
}
interface Prepared {
  campaignId: string;
  webId?: number;
  recipients: number | null;
  listName: string;
  segment: string;
  ready: boolean;
  problems: string[];
  /** What the campaign was built from; an edit since makes it stale. */
  builtFrom: string;
}

const SITE = 'https://www.ceramic.brussels';
const WIDTHS = { desktop: 700, phone: 375 } as const;

function readStudioToken(projectId?: string): string | undefined {
  if (!projectId || typeof localStorage === 'undefined') return undefined;
  try {
    const raw = localStorage.getItem(`__studio_auth_token_${projectId}`);
    return raw ? (JSON.parse(raw)?.token as string | undefined) : undefined;
  } catch {
    return undefined;
  }
}

export function NewsletterPane({ document, documentId }: Props) {
  const client = useClient({ apiVersion: '2024-01-01' });
  const user = useCurrentUser();
  const { projectId = '', dataset = 'production', token } = client.config();
  const doc = document.displayed ?? {};
  const html = useMemo(() => renderNewsletter(doc, { projectId, dataset, siteUrl: SITE }), [doc, projectId, dataset]);

  const [width, setWidth] = useState<keyof typeof WIDTHS>('desktop');

  /*
   * The pane fills the space it is given and the email scrolls inside it,
   * shrunk to fit when the pane is narrower than the email (never enlarged).
   */
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [paneHeight, setPaneHeight] = useState(600);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const parent = root.current?.parentElement;
    if (!parent || !stage.current) return;
    const measure = () => {
      setPaneHeight(Math.max(420, Math.min(parent.clientHeight, window.innerHeight)));
      if (stage.current) setRoom({ width: stage.current.clientWidth, height: stage.current.clientHeight });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    observer.observe(stage.current);
    measure();
    return () => observer.disconnect();
  }, []);
  const scale = room.width ? Math.min(1, room.width / WIDTHS[width]) : 1;

  /*
   * The frame loads once; after that each change is patched into it a moment
   * after the typing stops, so it neither flashes nor jumps to the top. The
   * base tag is the preview's own: without it a clicked link would replace
   * the email in the frame. A grey box marks a picture not chosen yet, which
   * the email leaves out. Sending never reads the frame, it posts `html`.
   */
  const frame = useRef<HTMLIFrameElement>(null);
  // Headings sent as pictures: the preview shows them drawn (kept in the
  // page, not uploaded), live text until they are.
  const [drawn, setDrawn] = useState(0);
  const { previewHtml, wanted } = useMemo(() => {
    const collect: TextSpec[] = [];
    const out = renderNewsletter(doc, { projectId, dataset, siteUrl: SITE, placeholders: true, collect, pictures: knownPreviews() });
    return { previewHtml: out.replace('<head>', '<head><base target="_blank"><style>html{overflow-anchor:none}</style>'), wanted: collect };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, projectId, dataset, drawn]);
  // Keyed on what is wanted, not on the HTML: switching to pictures leaves
  // the HTML as it was until they are drawn.
  const wantedKeys = wanted.map((s) => s.key).join(',');
  useEffect(() => {
    const known = knownPreviews();
    if (!wanted.some((s) => !known[s.key])) return;
    const id = window.setTimeout(() => {
      previewPictures(wanted).then(
        () => setDrawn((n) => n + 1),
        (e) => setError((e as Error).message),
      );
    }, 400);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantedKeys]);
  const [firstHtml] = useState(previewHtml);
  const latest = useRef(previewHtml);
  latest.current = previewHtml;
  const showLatest = useCallback(() => {
    const live = frame.current?.contentDocument;
    if (!live?.documentElement) return;
    // A section hidden or added reuses its neighbours' nodes, and the browser's
    // scroll anchoring then follows the wrong one: keep the place by hand.
    const top = live.documentElement.scrollTop;
    patchNode(live.documentElement, new DOMParser().parseFromString(latest.current, 'text/html').documentElement);
    live.documentElement.scrollTop = top;
  }, []);
  useEffect(() => {
    const id = window.setTimeout(showLatest, 250);
    return () => window.clearTimeout(id);
  }, [previewHtml, showLatest]);

  /* ------------------------------------------------------------ Mailchimp */

  const studioToken = token ?? readStudioToken(projectId);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [audiences, setAudiences] = useState<Audience[] | null>(null);
  const [listId, setListId] = useState('');
  const [segmentId, setSegmentId] = useState('');
  // Several tags at once (Roy, 3 Dec): either a saved segment or tags, never both.
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [tagMatch, setTagMatch] = useState<'any' | 'all'>('any');
  const [testTo, setTestTo] = useState(user?.email ?? '');
  const [preparedRaw, setPrepared] = useState<Prepared | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);

  // With the form beside this pane, the text can change after Prepare: an
  // edit, even a published one, means preparing again, or the campaign that
  // goes out is not the one on screen.
  const builtFrom = JSON.stringify([documentId, html, doc.subject, doc.previewText, doc.title, listId, segmentId, tagIds, tagMatch]);
  const prepared = preparedRaw?.builtFrom === builtFrom ? preparedRaw : null;

  const api = useCallback(
    async (body: Record<string, unknown>) => {
      const response = await fetch('/api/newsletters/mailchimp/', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', ...(studioToken ? { 'x-sanity-token': studioToken } : {}) },
        credentials: 'same-origin',
        body: JSON.stringify(body),
      });
      const answer = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(answer.error ?? `Failed (${response.status})`);
      return answer;
    },
    [studioToken],
  );

  const run = useCallback(
    async (label: string, fn: () => Promise<void>) => {
      setBusy(label);
      setError(null);
      setNotice(null);
      try {
        await fn();
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(null);
      }
    },
    [],
  );

  const loadAudiences = () =>
    run('audiences', async () => {
      const { audiences: list } = await api({ action: 'audiences' });
      setAudiences(list);
      if (list.length === 1) setListId(list[0].id);
    });

  /** Writes the campaign and a history line onto the document (draft and published alike). */
  const record = useCallback(
    async (fields: Record<string, unknown>, action: string, detail: string) => {
      const baseId = documentId.replace(/^drafts\./, '');
      // Both copies, so publishing the draft later cannot drop the history.
      const ids = [...(document.published ? [baseId] : []), ...(document.draft ? [`drafts.${baseId}`] : [])];
      const entry = { _type: 'nlSendLog', _key: Math.random().toString(36).slice(2, 10), at: new Date().toISOString(), by: user?.name ?? user?.email ?? '', action, detail };
      const tx = client.transaction();
      for (const id of ids) {
        tx.patch(id, (p) =>
          p
            .setIfMissing({ mailchimp: { _type: 'object', log: [] } })
            .setIfMissing({ 'mailchimp.log': [] })
            .set(Object.fromEntries(Object.entries(fields).map(([k, v]) => [`mailchimp.${k}`, v])))
            .append('mailchimp.log', [entry]),
        );
      }
      if (ids.length) await tx.commit({ autoGenerateArrayKeys: true });
    },
    [client, document.draft, document.published, documentId, user],
  );

  /**
   * What Mailchimp gets. As text: `html`. As pictures: every heading drawn
   * and uploaded first, then the email rendered again with their addresses.
   */
  const emailHtml = async () => {
    if (doc.headingsAs !== 'images') return html;
    const collect: TextSpec[] = [];
    renderNewsletter(doc, { projectId, dataset, siteUrl: SITE, collect });
    const pictures = await uploadPictures(collect, client);
    return renderNewsletter(doc, { projectId, dataset, siteUrl: SITE, pictures });
  };

  const common = async () => ({
    html: await emailHtml(),
    subject: doc.subject,
    previewText: doc.previewText,
    title: doc.title,
    campaignId: doc.mailchimp?.campaignId,
    listId,
    segmentId: segmentId && !tagIds.length ? Number(segmentId) : undefined,
    tagIds: tagIds.length ? tagIds : undefined,
    tagMatch,
  });

  const sendTest = () =>
    run('test', async () => {
      const emails = testTo.split(/[,;\s]+/).filter(Boolean);
      const answer = await api({ action: 'test', emails, ...(await common()) });
      await record({ campaignId: answer.campaignId, webId: answer.webId, status: 'save' }, 'test', `to ${answer.sentTo.join(', ')}`);
      setPrepared(null);
      setNotice(`Test sent to ${answer.sentTo.join(', ')}. It can take a minute to arrive.`);
    });

  const prepare = () =>
    run('prepare', async () => {
      const answer = await api({ action: 'prepare', ...(await common()) });
      await record({ campaignId: answer.campaignId, webId: answer.webId, status: answer.status }, 'prepared', `${answer.recipients} recipients`);
      setConfirming(false);
      setPrepared({ ...answer, builtFrom });
    });

  const send = () =>
    run('send', async () => {
      if (!prepared) return;
      const answer = await api({ action: 'send', campaignId: prepared.campaignId, expectRecipients: prepared.recipients });
      const where = `${people(answer.recipients)} on ${prepared.listName || 'the chosen audience'}`;
      if (isTestList(prepared.listName)) {
        // A send to the TEST audience does not use the newsletter up: the
        // next Prepare makes a fresh campaign (the route never reuses a sent
        // one), so the real send stays possible.
        await record({ status: 'tested', archiveUrl: answer.archiveUrl }, 'sent to test list', where);
        setNotice(`Sent to ${people(answer.recipients)} on ${prepared.listName}. This newsletter can still go to the real audience.`);
      } else {
        await record({ status: answer.status, archiveUrl: answer.archiveUrl }, 'sent', where);
        setNotice(`Sent to ${people(answer.recipients)} on ${prepared.listName}. Mailchimp is delivering it now.`);
      }
      setConfirming(false);
      setPrepared(null);
    });

  const sent = doc.mailchimp?.status === 'sent' || doc.mailchimp?.status === 'sending';
  const lastSend = [...(doc.mailchimp?.log ?? [])].reverse().find((l: any) => l?.action === 'sent');
  const sentWhen = lastSend?.at ? new Date(lastSend.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  const unpublished = !!document.draft;
  const list = audiences?.find((a) => a.id === listId);
  const tags = (list?.segments ?? []).filter((x) => x.type === 'static');
  const saved = (list?.segments ?? []).filter((x) => x.type !== 'static');

  return (
    <div ref={root} style={{ height: paneHeight, display: 'flex', flexDirection: 'column' }}>
      <Card padding={3} borderBottom>
        <Flex gap={2} align="center" wrap="wrap">
          <Button mode={width === 'desktop' ? 'default' : 'ghost'} text="Desktop" onClick={() => setWidth('desktop')} />
          <Button mode={width === 'phone' ? 'default' : 'ghost'} text="Phone" onClick={() => setWidth('phone')} />
          <Box flex={1}>
            <Text size={1} muted textOverflow="ellipsis">
              {doc.subject ? `Subject: ${doc.subject}` : 'No subject line yet'}
            </Text>
          </Box>
          {scale < 0.995 && (
            <Text size={1} muted>
              {Math.round(scale * 100)}%
            </Text>
          )}
        </Flex>
      </Card>

      <div ref={stage} style={{ flex: 1, minHeight: 0, overflow: 'hidden', background: '#e9e9e6' }}>
        <iframe
          ref={frame}
          title="Newsletter preview"
          srcDoc={firstHtml}
          onLoad={showLatest}
          sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          style={{
            display: 'block',
            width: WIDTHS[width],
            // The Studio caps a frame at its container (max-width: 100%), which
            // left a desktop email narrow enough to stack its columns.
            maxWidth: 'none',
            height: room.height / scale,
            marginLeft: Math.max(0, (room.width - WIDTHS[width] * scale) / 2),
            transform: `scale(${scale})`,
            transformOrigin: '0 0',
            border: 0,
            background: '#fff',
          }}
        />
      </div>

      <Card borderTop style={{ maxHeight: '55%', overflowY: 'auto', flex: 'none' }}>
        <Box padding={3}>
          <Stack gap={4}>
            <Flex align="center" gap={2}>
              <Button
                mode="bleed"
                text={`${controlsOpen ? '▾' : '▸'} Test & send with Mailchimp`}
                aria-expanded={controlsOpen}
                onClick={() => setControlsOpen((open) => !open)}
              />
              {doc.mailchimp?.status && <Badge tone={sent ? 'positive' : 'primary'}>{sent ? 'sent' : doc.mailchimp?.status === 'tested' ? 'sent to the test list' : 'campaign ready in Mailchimp'}</Badge>}
            </Flex>

            {controlsOpen && (<>
            {sent ? (
              <Text size={1}>
                This newsletter has gone out{lastSend ? ` to ${lastSend.detail}${sentWhen ? `, ${sentWhen}` : ''}${lastSend.by ? `, by ${lastSend.by}` : ''}` : ''}{doc.mailchimp?.archiveUrl ? <> - <a href={doc.mailchimp.archiveUrl} target="_blank" rel="noreferrer">web version</a></> : ''}. To send it again, duplicate it.
              </Text>
            ) : !audiences ? (
              <Button text="Connect to Mailchimp" tone="primary" onClick={loadAudiences} disabled={!!busy} icon={busy === 'audiences' ? Spinner : undefined} />
            ) : (
              <Stack gap={3}>
                <Stack gap={2}>
                  <Text size={1} weight="semibold">Audience</Text>
                  <Select value={listId} onChange={(e) => { setListId(e.currentTarget.value); setSegmentId(''); setTagIds([]); setPrepared(null); }}>
                    <option value="">Choose…</option>
                    {audiences.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.members ?? '?'} contacts)
                      </option>
                    ))}
                  </Select>
                  {list && saved.length > 0 && (
                    <Select value={tagIds.length ? '' : segmentId} onChange={(e) => { setSegmentId(e.currentTarget.value); setTagIds([]); setPrepared(null); }}>
                      <option value="">{tagIds.length ? 'Tagged people, below' : `Everyone in ${list.name}`}</option>
                      {saved.map((s) => (
                        <option key={s.id} value={s.id}>
                          Only: {s.name} ({s.members})
                        </option>
                      ))}
                    </Select>
                  )}
                  {list && tags.length > 0 && (
                    <Card border radius={2} padding={3}>
                      <Stack gap={3}>
                        <Text size={1} muted>
                          Or only people with these tags{tagIds.length ? '' : ' (none ticked: no tag filter)'}:
                        </Text>
                        {tags.map((tag) => (
                          <Flex key={tag.id} gap={2} align="center" as="label">
                            <Checkbox
                              checked={tagIds.includes(tag.id)}
                              onChange={(e) => {
                                const on = e.currentTarget.checked;
                                setTagIds((ids) => (on ? [...ids, tag.id] : ids.filter((id) => id !== tag.id)));
                                setSegmentId('');
                                setPrepared(null);
                              }}
                            />
                            <Text size={1}>
                              {tag.name} ({tag.members})
                            </Text>
                          </Flex>
                        ))}
                        {tagIds.length > 1 && (
                          <Flex gap={4}>
                            <Flex gap={2} align="center" as="label">
                              <Radio checked={tagMatch === 'any'} onChange={() => { setTagMatch('any'); setPrepared(null); }} />
                              <Text size={1}>any of these tags</Text>
                            </Flex>
                            <Flex gap={2} align="center" as="label">
                              <Radio checked={tagMatch === 'all'} onChange={() => { setTagMatch('all'); setPrepared(null); }} />
                              <Text size={1}>all of these tags</Text>
                            </Flex>
                          </Flex>
                        )}
                        {tagIds.length > 0 && <Text size={1} muted>Prepare shows how many people that is before anything is sent.</Text>}
                      </Stack>
                    </Card>
                  )}
                </Stack>

                <Stack gap={2}>
                  <Text size={1} weight="semibold">Test first</Text>
                  <Flex gap={2}>
                    <Box flex={1}>
                      <TextInput value={testTo} onChange={(e) => setTestTo(e.currentTarget.value)} placeholder="you@example.com, another@example.com" />
                    </Box>
                    <Button text="Send a test" mode="ghost" onClick={sendTest} disabled={!listId || !testTo || !!busy} icon={busy === 'test' ? Spinner : undefined} />
                  </Flex>
                  <Text size={1} muted>Up to five addresses. The VIP code shows as *|VIPCODE|* in a test.</Text>
                </Stack>

                <Stack gap={2}>
                  <Text size={1} weight="semibold">Send for real</Text>
                  {unpublished && <Text size={1}>Publish your changes first: what goes out must be what the document says.</Text>}
                  <Flex gap={2}>
                    <Button text="Prepare" mode="ghost" onClick={prepare} disabled={!listId || unpublished || !!busy} icon={busy === 'prepare' ? Spinner : undefined} />
                    {prepared && prepared.recipients !== 0 && (
                      <Button
                        text={`Send to ${people(prepared.recipients)}…`}
                        tone="critical"
                        onClick={() => setConfirming(true)}
                        disabled={!prepared.ready || unpublished || !!busy}
                      />
                    )}
                  </Flex>
                  {prepared && prepared.recipients === 0 && (
                    <Card padding={3} radius={2} tone="caution" border>
                      <Text size={1}>
                        Nobody on {prepared.listName} matches this selection
                        {prepared.segment ? ` (${prepared.segment})` : ''}, so there is nothing to send. Tick other tags, or choose
                        “any of these tags”, and prepare again.
                      </Text>
                    </Card>
                  )}
                  {prepared && prepared.recipients !== 0 && (
                    <Text size={1}>
                      Ready in Mailchimp for {prepared.listName}
                      {prepared.segment ? ` (${prepared.segment})` : ''}: {people(prepared.recipients)}.
                      {!prepared.ready && ` Mailchimp says it is not ready: ${prepared.problems.join(' ')}`}
                    </Text>
                  )}
                </Stack>
              </Stack>
            )}

            </>)}

            {error && (
              <Card tone="critical" padding={3} radius={2}>
                <Text size={1}>{error}</Text>
              </Card>
            )}
            {notice && (
              <Card tone="positive" padding={3} radius={2}>
                <Text size={1}>{notice}</Text>
              </Card>
            )}
          </Stack>
        </Box>
      </Card>

      {confirming && prepared && (
        <Dialog id="newsletter-send" header="Send this newsletter?" onClose={() => setConfirming(false)} width={1}>
          <Box padding={4}>
            <Stack gap={4}>
              <Text>
                “{doc.subject}” goes to <strong>{people(prepared.recipients)}</strong> in {prepared.listName}
                {prepared.segment ? ` (${prepared.segment})` : ''}. This cannot be undone.
              </Text>
              <Flex gap={2} justify="flex-end">
                <Button text="Cancel" mode="ghost" onClick={() => setConfirming(false)} />
                <Button text={`Send to ${people(prepared.recipients)}`} tone="critical" onClick={send} disabled={!!busy} icon={busy === 'send' ? Spinner : undefined} />
              </Flex>
            </Stack>
          </Box>
        </Dialog>
      )}
    </div>
  );
}

/** "1 person", "2 people". */
function people(n: number | null | undefined): string {
  return n === 1 ? '1 person' : `${n ?? '?'} people`;
}
