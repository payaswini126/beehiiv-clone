import express, { type NextFunction, type Request, type Response } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ensureWorkspace, getDb, resetWorkspace } from './db.js';
import { createSync, type SyncDb } from './wsync.js';
import { MILESTONES, isEmail, parseImport, pct, refCode, rewardProgress, scoreSubject, simulateSend, slugify, unit, type Block, type VariantResult } from './sim.js';

type SubRow = { id: string; email: string; name: string; tier: 'free' | 'premium'; status: 'active' | 'unsubscribed'; source: string; referrer_id: string | null; ref_code: string; engagement: number; created_at: number };
type PostRow = { id: string; slug: string; title: string; subtitle: string; blocks: string; status: 'draft' | 'sent'; audience: 'all' | 'free' | 'premium'; subjects: string; results: string | null; winner: number | null; sent_at: number | null; created_at: number };
type PubRow = { ws: string; name: string; tagline: string; sender: string };

const DAY = 86_400_000;
const app = express();
app.disable('x-powered-by');
const wsIdOf = (req: Request) => String(req.header('x-workspace-id') || 'public-demo');
const validWs = (id: string) => /^[a-zA-Z0-9-]{6,64}$/.test(id);

app.use(createSync({
  db: () => getDb() as unknown as SyncDb,
  tables: [{ name: 'publications', where: 'ws = ?' }, { name: 'subscribers', where: 'ws = ?' }, { name: 'posts', where: 'ws = ?' }],
  wsOf: (req) => (validWs(wsIdOf(req)) ? wsIdOf(req) : 'invalid'),
}).middleware);
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', (_req, res) => { res.json({ ok: true, service: 'hivelet-api', time: new Date().toISOString() }); });

function ws(req: Request, res: Response, next: NextFunction) {
  const id = wsIdOf(req);
  if (!validWs(id)) { res.status(400).json({ error: 'Invalid workspace id' }); return; }
  ensureWorkspace(id);
  res.locals.ws = id;
  next();
}
const W = (res: Response) => res.locals.ws as string;
const db = () => getDb();
const pub = (w: string) => db().prepare('SELECT * FROM publications WHERE ws = ?').get(w) as PubRow;
const activeSubs = (w: string) => db().prepare("SELECT * FROM subscribers WHERE ws = ? AND status = 'active'").all(w) as SubRow[];

const toPost = (p: PostRow) => {
  const results = p.results ? (JSON.parse(p.results) as VariantResult[]) : null;
  const sent = results?.reduce((s, v) => s + v.sent, 0) ?? 0;
  const opens = results?.reduce((s, v) => s + v.opens, 0) ?? 0;
  const clicks = results?.reduce((s, v) => s + v.clicks, 0) ?? 0;
  return { id: p.id, slug: p.slug, title: p.title, subtitle: p.subtitle, blocks: JSON.parse(p.blocks) as Block[], status: p.status, audience: p.audience,
    subjects: JSON.parse(p.subjects) as string[], results, winner: p.winner, sentAt: p.sent_at, createdAt: p.created_at,
    stats: results ? { sent, opens, clicks, openRate: pct(opens, sent), clickRate: pct(clicks, sent) } : null };
};
const toSub = (s: SubRow, refs = 0) => ({ id: s.id, email: s.email, name: s.name, tier: s.tier, status: s.status, source: s.source, refCode: s.ref_code,
  engagement: s.engagement, createdAt: s.created_at, referrals: refs });

app.get('/api/overview', ws, (_req, res) => {
  const w = W(res); const now = Date.now();
  const all = db().prepare('SELECT * FROM subscribers WHERE ws = ?').all(w) as SubRow[];
  const active = all.filter((s) => s.status === 'active');
  const series: { date: string; total: number; added: number }[] = [];
  const start = new Date(now - 29 * DAY); start.setHours(0, 0, 0, 0);
  for (let i = 0; i < 30; i++) {
    const a = start.getTime() + i * DAY;
    series.push({ date: new Date(a).toISOString().slice(0, 10), total: active.filter((s) => s.created_at < a + DAY).length, added: active.filter((s) => s.created_at >= a && s.created_at < a + DAY).length });
  }
  const sent = (db().prepare("SELECT * FROM posts WHERE ws = ? AND status = 'sent' ORDER BY sent_at DESC").all(w) as PostRow[]).map(toPost);
  const totals = sent.reduce((acc, p) => ({ sent: acc.sent + (p.stats?.sent ?? 0), opens: acc.opens + (p.stats?.opens ?? 0), clicks: acc.clicks + (p.stats?.clicks ?? 0) }), { sent: 0, opens: 0, clicks: 0 });
  const sources: Record<string, number> = {};
  for (const s of active) sources[s.source] = (sources[s.source] ?? 0) + 1;
  const last30 = active.filter((s) => s.created_at >= now - 30 * DAY).length;
  res.json({
    publication: pub(w), subscribers: active.length, premium: active.filter((s) => s.tier === 'premium').length,
    unsubscribed: all.length - active.length, added30: last30, openRate: pct(totals.opens, totals.sent), clickRate: pct(totals.clicks, totals.sent),
    series, sources: Object.entries(sources).map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n),
    recent: sent.slice(0, 4).map((p) => ({ id: p.id, title: p.title, sentAt: p.sentAt, stats: p.stats })),
  });
});

/* ---------- audience ---------- */
const SEGMENTS = ['all', 'engaged', 'cold', 'premium', 'referred', 'unsubscribed'] as const;
app.get('/api/subscribers', ws, (req, res) => {
  const w = W(res);
  const seg = (SEGMENTS as readonly string[]).includes(String(req.query.segment)) ? String(req.query.segment) : 'all';
  const q = String(req.query.q ?? '').toLowerCase().slice(0, 60);
  const all = db().prepare('SELECT * FROM subscribers WHERE ws = ? ORDER BY created_at DESC').all(w) as SubRow[];
  const refs = new Map<string, number>();
  for (const s of all) if (s.referrer_id) refs.set(s.referrer_id, (refs.get(s.referrer_id) ?? 0) + 1);
  const filt = all.filter((s) => {
    if (seg === 'unsubscribed') { if (s.status !== 'unsubscribed') return false; } else if (s.status !== 'active') return false;
    if (seg === 'engaged' && s.engagement < 0.6) return false;
    if (seg === 'cold' && s.engagement >= 0.25) return false;
    if (seg === 'premium' && s.tier !== 'premium') return false;
    if (seg === 'referred' && s.source !== 'referral') return false;
    return !q || s.email.includes(q) || s.name.toLowerCase().includes(q);
  });
  const counts = Object.fromEntries(SEGMENTS.map((sg) => [sg, 0])) as Record<string, number>;
  for (const s of all) {
    if (s.status === 'unsubscribed') { counts.unsubscribed++; continue; }
    counts.all++; if (s.engagement >= 0.6) counts.engaged++; if (s.engagement < 0.25) counts.cold++;
    if (s.tier === 'premium') counts.premium++; if (s.source === 'referral') counts.referred++;
  }
  res.json({ total: filt.length, counts, subscribers: filt.slice(0, 50).map((s) => toSub(s, refs.get(s.id) ?? 0)) });
});

const NewSub = z.object({ email: z.string().trim().toLowerCase().refine(isEmail, 'Enter a valid email'), name: z.string().trim().max(40).optional(), tier: z.enum(['free', 'premium']).default('free') });

function insertSub(w: string, email: string, name: string, tier: 'free' | 'premium', source: string, referrerId: string | null) {
  const exists = db().prepare('SELECT * FROM subscribers WHERE ws = ? AND email = ?').get(w, email) as SubRow | undefined;
  if (exists) {
    if (exists.status === 'unsubscribed') db().prepare("UPDATE subscribers SET status = 'active' WHERE id = ?").run(exists.id);
    return { sub: db().prepare('SELECT * FROM subscribers WHERE id = ?').get(exists.id) as SubRow, created: false };
  }
  const id = randomUUID();
  db().prepare(`INSERT INTO subscribers (id, ws, email, name, tier, status, source, referrer_id, ref_code, engagement, created_at) VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`)
    .run(id, w, email, name || email.split('@')[0], tier, source, referrerId, refCode(id), Math.round((0.45 + unit(id) * 0.5) * 100) / 100, Date.now());
  return { sub: db().prepare('SELECT * FROM subscribers WHERE id = ?').get(id) as SubRow, created: true };
}

app.post('/api/subscribers', ws, (req, res) => {
  const parsed = NewSub.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid subscriber' }); return; }
  const r = insertSub(W(res), parsed.data.email, parsed.data.name ?? '', parsed.data.tier, 'manual', null);
  res.status(r.created ? 201 : 200).json({ subscriber: toSub(r.sub), created: r.created });
});

app.post('/api/subscribers/import', ws, (req, res) => {
  const parsed = z.object({ text: z.string().max(20000) }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Paste up to 20,000 characters' }); return; }
  const { rows, invalid } = parseImport(parsed.data.text);
  if (rows.length > 200) { res.status(400).json({ error: 'Import up to 200 rows at a time in the demo' }); return; }
  let added = 0, existing = 0;
  for (const r of rows) { if (insertSub(W(res), r.email, r.name, 'free', 'import', null).created) added++; else existing++; }
  res.json({ added, existing, invalid });
});

app.patch('/api/subscribers/:id', ws, (req, res) => {
  const parsed = z.object({ tier: z.enum(['free', 'premium']).optional(), status: z.enum(['active', 'unsubscribed']).optional() }).strict().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid change' }); return; }
  const w = W(res);
  const cur = db().prepare('SELECT * FROM subscribers WHERE id = ? AND ws = ?').get(req.params.id, w) as SubRow | undefined;
  if (!cur) { res.status(404).json({ error: 'Subscriber not found' }); return; }
  db().prepare('UPDATE subscribers SET tier = ?, status = ? WHERE id = ?').run(parsed.data.tier ?? cur.tier, parsed.data.status ?? cur.status, cur.id);
  res.json({ subscriber: toSub(db().prepare('SELECT * FROM subscribers WHERE id = ?').get(cur.id) as SubRow) });
});

/* ---------- posts ---------- */
const BlockIn = z.object({ type: z.enum(['heading', 'paragraph', 'quote', 'button', 'divider']), text: z.string().max(2000).optional(), url: z.string().max(300).optional() });
const PostIn = z.object({ title: z.string().trim().min(1).max(100), subtitle: z.string().max(160).default(''), blocks: z.array(BlockIn).max(40).default([]), subjects: z.array(z.string().max(120)).max(2).optional() });

app.get('/api/posts', ws, (_req, res) => {
  res.json({ posts: (db().prepare('SELECT * FROM posts WHERE ws = ? ORDER BY COALESCE(sent_at, created_at) DESC').all(W(res)) as PostRow[]).map(toPost) });
});
app.get('/api/posts/:id', ws, (req, res) => {
  const p = db().prepare('SELECT * FROM posts WHERE id = ? AND ws = ?').get(req.params.id, W(res)) as PostRow | undefined;
  if (!p) { res.status(404).json({ error: 'Post not found' }); return; }
  res.json({ post: toPost(p) });
});
app.post('/api/posts', ws, (req, res) => {
  const parsed = PostIn.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid post' }); return; }
  const id = randomUUID(); const p = parsed.data;
  db().prepare(`INSERT INTO posts (id, ws, slug, title, subtitle, blocks, status, audience, subjects, results, winner, sent_at, created_at) VALUES (?, ?, ?, ?, ?, ?, 'draft', 'all', ?, NULL, NULL, NULL, ?)`)
    .run(id, W(res), slugify(p.title), p.title, p.subtitle, JSON.stringify(p.blocks), JSON.stringify(p.subjects ?? [p.title]), Date.now());
  res.status(201).json({ post: toPost(db().prepare('SELECT * FROM posts WHERE id = ?').get(id) as PostRow) });
});
app.patch('/api/posts/:id', ws, (req, res) => {
  const parsed = PostIn.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid post' }); return; }
  const w = W(res);
  const cur = db().prepare('SELECT * FROM posts WHERE id = ? AND ws = ?').get(req.params.id, w) as PostRow | undefined;
  if (!cur) { res.status(404).json({ error: 'Post not found' }); return; }
  if (cur.status === 'sent') { res.status(409).json({ error: 'Sent posts cannot be edited' }); return; }
  const p = parsed.data;
  db().prepare('UPDATE posts SET title = ?, slug = ?, subtitle = ?, blocks = ?, subjects = ? WHERE id = ?').run(
    p.title ?? cur.title, slugify(p.title ?? cur.title), p.subtitle ?? cur.subtitle, p.blocks ? JSON.stringify(p.blocks) : cur.blocks, p.subjects ? JSON.stringify(p.subjects) : cur.subjects, cur.id);
  res.json({ post: toPost(db().prepare('SELECT * FROM posts WHERE id = ?').get(cur.id) as PostRow) });
});
app.delete('/api/posts/:id', ws, (req, res) => {
  const r = db().prepare("DELETE FROM posts WHERE id = ? AND ws = ? AND status = 'draft'").run(req.params.id, W(res));
  if (!r.changes) { res.status(404).json({ error: 'Draft not found' }); return; }
  res.status(204).end();
});

app.post('/api/subject-score', (req, res) => {
  const s = z.object({ subject: z.string().max(200) }).safeParse(req.body);
  if (!s.success) { res.status(400).json({ error: 'subject is required' }); return; }
  res.json(scoreSubject(s.data.subject));
});

/** Sends a draft to the chosen audience. Two subjects = A/B test, the higher open rate wins. */
app.post('/api/posts/:id/send', ws, (req, res) => {
  const parsed = z.object({ subjects: z.array(z.string().trim().min(3).max(120)).min(1).max(2), audience: z.enum(['all', 'free', 'premium']).default('all') }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Add one or two subject lines (3-120 characters)' }); return; }
  const w = W(res);
  const cur = db().prepare('SELECT * FROM posts WHERE id = ? AND ws = ?').get(req.params.id, w) as PostRow | undefined;
  if (!cur) { res.status(404).json({ error: 'Post not found' }); return; }
  if (cur.status === 'sent') { res.status(409).json({ error: 'Already sent' }); return; }
  const recips = activeSubs(w).filter((s) => parsed.data.audience === 'all' || s.tier === parsed.data.audience);
  if (!recips.length) { res.status(422).json({ error: 'No active subscribers in that audience' }); return; }
  const blocks = JSON.parse(cur.blocks) as Block[];
  const r = simulateSend(cur.id, recips, parsed.data.subjects, blocks.some((b) => b.type === 'button'));
  db().prepare("UPDATE posts SET status = 'sent', audience = ?, subjects = ?, results = ?, winner = ?, sent_at = ? WHERE id = ?")
    .run(parsed.data.audience, JSON.stringify(parsed.data.subjects), JSON.stringify(r.variants), r.winner, Date.now(), cur.id);
  res.json({ post: toPost(db().prepare('SELECT * FROM posts WHERE id = ?').get(cur.id) as PostRow) });
});

/* ---------- referrals ---------- */
app.get('/api/referrals', ws, (_req, res) => {
  const w = W(res);
  const all = db().prepare('SELECT * FROM subscribers WHERE ws = ?').all(w) as SubRow[];
  const counts = new Map<string, number>();
  for (const s of all) if (s.referrer_id) counts.set(s.referrer_id, (counts.get(s.referrer_id) ?? 0) + 1);
  const byId = new Map(all.map((s) => [s.id, s]));
  const leaders = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => ({ ...toSub(byId.get(id)!, n), progress: rewardProgress(n) }));
  const referred = all.filter((s) => s.source === 'referral' && s.status === 'active').length;
  const active = all.filter((s) => s.status === 'active').length;
  res.json({ milestones: MILESTONES, referred, share: pct(referred, active), referrers: counts.size, leaders,
    rewardsEarned: [...counts.values()].reduce((s, n) => s + rewardProgress(n).earned.length, 0) });
});

/* ---------- public web edition ---------- */
app.get('/api/public', ws, (_req, res) => {
  const w = W(res);
  const posts = (db().prepare("SELECT * FROM posts WHERE ws = ? AND status = 'sent' ORDER BY sent_at DESC").all(w) as PostRow[]).map(toPost)
    .map(({ slug, title, subtitle, sentAt }) => ({ slug, title, subtitle, sentAt }));
  res.json({ publication: pub(w), subscribers: activeSubs(w).length, posts });
});
app.get('/api/public/posts/:slug', ws, (req, res) => {
  const p = db().prepare("SELECT * FROM posts WHERE ws = ? AND slug = ? AND status = 'sent'").get(W(res), req.params.slug) as PostRow | undefined;
  if (!p) { res.status(404).json({ error: 'Post not found' }); return; }
  const { title, subtitle, blocks, sentAt, slug } = toPost(p);
  res.json({ publication: pub(W(res)), post: { title, subtitle, blocks, sentAt, slug } });
});
app.post('/api/public/subscribe', ws, (req, res) => {
  const parsed = z.object({ email: z.string().trim().toLowerCase().refine(isEmail, 'Enter a valid email'), name: z.string().trim().max(40).optional(), ref: z.string().max(12).optional() }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid email' }); return; }
  const w = W(res);
  const referrer = parsed.data.ref ? db().prepare('SELECT * FROM subscribers WHERE ws = ? AND ref_code = ?').get(w, parsed.data.ref.toLowerCase()) as SubRow | undefined : undefined;
  const r = insertSub(w, parsed.data.email, parsed.data.name ?? '', 'free', referrer ? 'referral' : 'organic', referrer?.id ?? null);
  const refs = Number((db().prepare('SELECT COUNT(*) AS n FROM subscribers WHERE ws = ? AND referrer_id = ?').get(w, r.sub.id) as { n: number }).n);
  res.status(r.created ? 201 : 200).json({ created: r.created, refCode: r.sub.ref_code, referredBy: referrer?.name ?? null, progress: rewardProgress(refs) });
});

app.post('/api/reset', ws, (_req, res) => { resetWorkspace(W(res)); res.json({ ok: true }); });
app.use('/api', (_req, res) => { res.status(404).json({ error: 'Not found' }); });
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => { console.error(err); res.status(500).json({ error: 'Something went wrong' }); });

export default app;
