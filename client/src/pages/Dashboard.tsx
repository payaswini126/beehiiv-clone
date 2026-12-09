import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Reorder } from 'motion/react';
import Nav from '../components/Nav';
import EmailBody from '../components/EmailBody';
import { api, fmtDate, type Block, type Overview, type Post, type Referrals, type SubjectScore, type Subscriber } from '../lib/api';
import { useCountUp, withViewTransition } from '../lib/motion';

type Tab = 'overview' | 'posts' | 'audience' | 'referrals';
const TABS: [Tab, string][] = [['overview', 'Overview'], ['posts', 'Posts'], ['audience', 'Audience'], ['referrals', 'Referrals']];

function useToast() {
  const [msg, setMsg] = useState('');
  const t = useRef(0);
  const show = useCallback((m: string) => { setMsg(m); window.clearTimeout(t.current); t.current = window.setTimeout(() => setMsg(''), 3400); }, []);
  return { msg, show };
}

export default function Dashboard() {
  const [tab, setTab] = useState<Tab>('overview');
  const [stamp, setStamp] = useState(0);
  const toast = useToast();
  const go = (t: Tab) => withViewTransition(() => setTab(t));
  const idx = TABS.findIndex(([t]) => t === tab);
  return (
    <div className="paper">
      <a className="skip" href="#dash">Skip to dashboard</a>
      <Nav tone="light" />
      <main className="dash" id="dash">
        <div className="dash__head">
          <div>
            <p className="hud-label">DASHBOARD · THE POLLEN POST · DEMO WORKSPACE</p>
            <h1 className="dash__title">Your <span className="serif">hive</span>, at a glance</h1>
          </div>
          <div className="dash__actions">
            <Link to="/p" className="btn btn--ink">Web edition ↗</Link>
            <button type="button" className="btn btn--line-dark" onClick={async () => { await api.reset(); setStamp((s) => s + 1); toast.show('Demo data restored'); }}>Reset demo</button>
          </div>
        </div>
        <div className="tabs" role="tablist" aria-label="Dashboard sections" style={{ '--i': idx } as React.CSSProperties}>
          <span className="tabs__thumb" aria-hidden="true" />
          {TABS.map(([t, l]) => <button key={t} type="button" role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls={`panel-${t}`} onClick={() => go(t)}>{l}</button>)}
        </div>
        <section role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="dpanel" style={{ viewTransitionName: 'panel' }} key={`${tab}-${stamp}`}>
          {tab === 'overview' && <OverviewPanel onOpen={() => go('posts')} />}
          {tab === 'posts' && <PostsPanel toast={toast.show} />}
          {tab === 'audience' && <AudiencePanel toast={toast.show} />}
          {tab === 'referrals' && <ReferralsPanel />}
        </section>
        <p className="toast" role="status" aria-live="polite">{toast.msg}</p>
      </main>
    </div>
  );
}

function Kpi({ label, value, suffix = '', tone, note }: { label: string; value: number; suffix?: string; tone: string; note?: string }) {
  const v = useCountUp(value);
  return <div className={`kpi t-${tone}`}><span className="kpi__label">{label}</span><span className="kpi__value">{suffix ? v.toFixed(1) : Math.round(v).toLocaleString('en-IN')}{suffix}</span>{note && <span className="kpi__note">{note}</span>}</div>;
}

function OverviewPanel({ onOpen }: { onOpen: () => void }) {
  const [o, setO] = useState<Overview | null>(null);
  useEffect(() => { api.overview().then(setO).catch(() => undefined); }, []);
  if (!o) return <p role="status" className="mono">Loading overview…</p>;
  const max = Math.max(...o.series.map((s) => s.total), 1);
  const min = Math.min(...o.series.map((s) => s.total));
  const pts = o.series.map((s, i) => `${(i / (o.series.length - 1)) * 100},${100 - ((s.total - min) / Math.max(1, max - min)) * 86 - 7}`).join(' ');
  const srcTotal = o.sources.reduce((s, x) => s + x.n, 0) || 1;
  return (
    <div>
      <div className="kpis">
        <Kpi label="Active readers" value={o.subscribers} tone="honey" note={`+${o.added30} in 30 days`} />
        <Kpi label="Paid readers" value={o.premium} tone="lilac" note={`${o.unsubscribed} unsubscribed all-time`} />
        <Kpi label="Avg open rate" value={o.openRate} suffix="%" tone="mint" note="across sent issues" />
        <Kpi label="Avg click rate" value={o.clickRate} suffix="%" tone="coral" note="button and link clicks" />
      </div>
      <div className="grid2">
        <div className="card">
          <h2 className="card__t">Readers, last 30 days</h2>
          <svg className="growth" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`Reader count grew from ${min} to ${max} over 30 days`}>
            <polyline points={`0,100 ${pts} 100,100`} className="growth__fill" />
            <polyline points={pts} className="growth__line" />
          </svg>
          <div className="growth__axis mono"><span>{o.series[0].date}</span><span>{min} → {max}</span><span>{o.series[o.series.length - 1].date}</span></div>
        </div>
        <div className="card">
          <h2 className="card__t">Where readers came from</h2>
          <ul className="srcs">
            {o.sources.map((s, i) => (
              <li key={s.name}><span className="srcs__n">{s.name}</span><span className="srcs__bar"><span className={`t-${['honey', 'lime', 'lilac', 'mint', 'coral'][i % 5]}`} style={{ width: `${(s.n / srcTotal) * 100}%` }} /></span><span className="mono">{Math.round((s.n / srcTotal) * 100)}%</span></li>
            ))}
          </ul>
        </div>
      </div>
      <div className="card">
        <div className="card__row"><h2 className="card__t">Recent sends</h2><button type="button" className="btn btn--ink btn--sm" onClick={onOpen}>Write a new issue</button></div>
        <table className="tbl">
          <caption className="sr-only">Recent sends with open and click rates</caption>
          <thead><tr><th scope="col">Issue</th><th scope="col">Sent</th><th scope="col">Recipients</th><th scope="col">Opens</th><th scope="col">Clicks</th></tr></thead>
          <tbody>{o.recent.map((p) => <tr key={p.id}><td>{p.title}</td><td>{fmtDate(p.sentAt)}</td><td>{p.stats.sent}</td><td>{p.stats.openRate}%</td><td>{p.stats.clickRate}%</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

type EBlock = Block & { key: string };
const newKey = () => Math.random().toString(36).slice(2, 10);

function PostsPanel({ toast }: { toast: (m: string) => void }) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const load = useCallback(() => api.posts().then((r) => { setPosts(r.posts); return r.posts; }), []);
  useEffect(() => { load().then((ps) => setOpenId((cur) => cur ?? ps.find((p) => p.status === 'draft')?.id ?? null)).catch(() => undefined); }, [load]);
  const create = async () => {
    const { post } = await api.createPost({ title: 'Untitled issue', subtitle: '', blocks: [{ type: 'paragraph', text: 'Start writing here, {{name}}.' }] });
    await load(); withViewTransition(() => setOpenId(post.id)); toast('New draft created');
  };
  if (!posts) return <p role="status" className="mono">Loading posts…</p>;
  const open = posts.find((p) => p.id === openId) ?? null;
  return (
    <div className="posts">
      <aside className="plist">
        <button type="button" className="btn btn--honey plist__new" onClick={create}>+ New issue</button>
        <ul>
          {posts.map((p) => (
            <li key={p.id}>
              <button type="button" className={`pitem ${p.id === openId ? 'is-on' : ''}`} aria-current={p.id === openId} onClick={() => withViewTransition(() => setOpenId(p.id))}>
                <span className={`pill ${p.status === 'draft' ? 'pill--draft' : 'pill--sent'}`}>{p.status}</span>
                <span className="pitem__t">{p.title}</span>
                <span className="mono pitem__m">{p.stats ? `${p.stats.openRate}% opens · ${p.stats.sent} sent` : `edited ${fmtDate(p.createdAt)}`}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <div className="pmain">
        {!open ? <p className="mono">Pick an issue or start a new one.</p>
          : open.status === 'sent' ? <SendReport post={open} />
            : <Editor key={open.id} post={open} onSent={async () => { await load(); }} onDeleted={async () => { setOpenId(null); await load(); }} toast={toast} />}
      </div>
    </div>
  );
}

function Meter({ subject }: { subject: string }) {
  const [s, setS] = useState<SubjectScore | null>(null);
  useEffect(() => {
    const t = window.setTimeout(() => { api.score(subject).then(setS).catch(() => undefined); }, 250);
    return () => window.clearTimeout(t);
  }, [subject]);
  const v = s?.score ?? 0;
  const tone = v >= 75 ? 'mint' : v >= 55 ? 'honey' : 'coral';
  return (
    <div className="meter">
      <div className="meter__bar" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} aria-label="Subject line score"><span className={`t-${tone}`} style={{ transform: `scaleX(${v / 100})` }} /></div>
      <span className="mono meter__v">{v}/100</span>
      {s && s.tips.length > 0 && <ul className="meter__tips">{s.tips.map((t) => <li key={t}>{t}</li>)}</ul>}
    </div>
  );
}

function Editor({ post, onSent, onDeleted, toast }: { post: Post; onSent: () => Promise<unknown>; onDeleted: () => Promise<unknown>; toast: (m: string) => void }) {
  const [title, setTitle] = useState(post.title);
  const [subtitle, setSubtitle] = useState(post.subtitle);
  const [blocks, setBlocks] = useState<EBlock[]>(post.blocks.map((b) => ({ ...b, key: newKey() })));
  const [subA, setSubA] = useState(post.subjects[0] ?? post.title);
  const [ab, setAb] = useState(post.subjects.length > 1);
  const [subB, setSubB] = useState(post.subjects[1] ?? '');
  const [audience, setAudience] = useState<Post['audience']>('all');
  const [saving, setSaving] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [sending, setSending] = useState(false);
  const first = useRef(true);
  const strip = (bs: EBlock[]): Block[] => bs.map(({ key: _k, ...b }) => b);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSaving('saving');
    const t = window.setTimeout(() => {
      api.updatePost(post.id, { title: title.trim() || 'Untitled issue', subtitle, blocks: strip(blocks), subjects: ab && subB.trim() ? [subA, subB] : [subA] })
        .then(() => setSaving('saved')).catch((e: Error) => { setSaving('idle'); toast(e.message); });
    }, 600);
    return () => window.clearTimeout(t);
  }, [title, subtitle, blocks, subA, subB, ab, post.id, toast]);

  const setBlock = (key: string, p: Partial<Block>) => setBlocks((bs) => bs.map((b) => (b.key === key ? { ...b, ...p } : b)));
  const add = (type: Block['type']) => setBlocks((bs) => [...bs, { key: newKey(), type, text: type === 'divider' ? undefined : type === 'button' ? 'Read more' : '', url: type === 'button' ? 'https://' : undefined }]);
  const move = (i: number, d: -1 | 1) => setBlocks((bs) => { const j = i + d; if (j < 0 || j >= bs.length) return bs; const c = [...bs]; [c[i], c[j]] = [c[j], c[i]]; return c; });
  const send = async () => {
    setSending(true);
    try {
      const subjects = ab && subB.trim() ? [subA, subB] : [subA];
      const { post: sent } = await api.send(post.id, subjects, audience);
      toast(`Sent to ${sent.stats?.sent} readers${subjects.length > 1 ? ` · subject ${sent.winner === 0 ? 'A' : 'B'} won` : ''} 🐝`);
      await onSent();
    } catch (e) { toast((e as Error).message); } finally { setSending(false); }
  };

  return (
    <div className="editor">
      <div className="editor__write card">
        <div className="card__row"><h2 className="card__t">Write</h2><span className="mono save">{saving === 'saving' ? 'saving…' : saving === 'saved' ? 'saved ✓' : 'draft'}</span></div>
        <label>Title<input value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>Subtitle<input value={subtitle} maxLength={160} onChange={(e) => setSubtitle(e.target.value)} /></label>
        <Reorder.Group axis="y" values={blocks} onReorder={setBlocks} className="blocks">
          {blocks.map((b, i) => (
            <Reorder.Item key={b.key} value={b} className={`blk blk--${b.type}`}>
              <div className="blk__bar">
                <span className="mono blk__type">⋮⋮ {b.type}</span>
                <span className="blk__ctrl">
                  <button type="button" className="mini" aria-label={`Move ${b.type} block up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button type="button" className="mini" aria-label={`Move ${b.type} block down`} disabled={i === blocks.length - 1} onClick={() => move(i, 1)}>↓</button>
                  <button type="button" className="mini" aria-label={`Delete ${b.type} block`} onClick={() => setBlocks((bs) => bs.filter((x) => x.key !== b.key))}>✕</button>
                </span>
              </div>
              {b.type !== 'divider' && (
                <>
                  <label className="sr-only" htmlFor={`b-${b.key}`}>{b.type} text</label>
                  {b.type === 'paragraph' || b.type === 'quote'
                    ? <textarea id={`b-${b.key}`} rows={3} value={b.text ?? ''} onChange={(e) => setBlock(b.key, { text: e.target.value })} />
                    : <input id={`b-${b.key}`} value={b.text ?? ''} onChange={(e) => setBlock(b.key, { text: e.target.value })} />}
                </>
              )}
              {b.type === 'button' && <><label className="sr-only" htmlFor={`u-${b.key}`}>Button link</label><input id={`u-${b.key}`} className="mono" value={b.url ?? ''} onChange={(e) => setBlock(b.key, { url: e.target.value })} /></>}
            </Reorder.Item>
          ))}
        </Reorder.Group>
        <div className="addblk" role="group" aria-label="Add a block">
          {(['paragraph', 'heading', 'quote', 'button', 'divider'] as Block['type'][]).map((t) => <button key={t} type="button" className="chipbtn" onClick={() => add(t)}>+ {t}</button>)}
        </div>
      </div>
      <div className="editor__side">
        <div className="card t-cream sendbox">
          <h2 className="card__t">Send</h2>
          <label>Subject {ab ? 'A' : ''}<input value={subA} maxLength={120} onChange={(e) => setSubA(e.target.value)} /></label>
          <Meter subject={subA} />
          <label className="row-check">
            <button type="button" role="switch" aria-checked={ab} className={`switch ${ab ? 'is-on' : ''}`} aria-label="A/B test the subject line" onClick={() => setAb(!ab)}><span /></button>
            A/B test a second subject
          </label>
          {ab && <><label>Subject B<input value={subB} maxLength={120} onChange={(e) => setSubB(e.target.value)} placeholder="Try a question or a number" /></label><Meter subject={subB} /></>}
          <fieldset className="pills"><legend>Audience</legend>
            {(['all', 'free', 'premium'] as const).map((a) => <button key={a} type="button" aria-pressed={audience === a} className={`pillbtn ${audience === a ? 'is-on' : ''}`} onClick={() => setAudience(a)}>{a === 'all' ? 'Everyone' : a === 'free' ? 'Free readers' : 'Paid readers'}</button>)}
          </fieldset>
          <div className="sendbox__go">
            <button type="button" className="btn btn--ink" disabled={sending || subA.trim().length < 3} onClick={send}>{sending ? 'Sending…' : 'Send now'}</button>
            <button type="button" className="btn btn--line-dark btn--sm" onClick={async () => { await api.deletePost(post.id); toast('Draft deleted'); await onDeleted(); }}>Delete draft</button>
          </div>
        </div>
        <div className="card preview">
          <p className="hud-label">INBOX PREVIEW · {'{{name}}'} = Aanya</p>
          <div className="inbox"><b>The Pollen Post</b><span>{(subA || '(no subject)').replace(/\{\{\s*name\s*\}\}/gi, 'Aanya')}</span></div>
          <div className="emailpv">
            <h3 className="emailpv__t">{title}</h3>
            {subtitle && <p className="emailpv__s">{subtitle}</p>}
            <EmailBody blocks={strip(blocks)} name="Aanya" />
          </div>
        </div>
      </div>
    </div>
  );
}

function SendReport({ post }: { post: Post }) {
  return (
    <div className="report">
      <div className="card">
        <p className="hud-label">SEND REPORT · {post.sentAt ? fmtDate(post.sentAt) : ''} · AUDIENCE: {post.audience.toUpperCase()}</p>
        <h2 className="report__t">{post.title}</h2>
        <div className="kpis kpis--3">
          <Kpi label="Delivered" value={post.stats?.sent ?? 0} tone="honey" />
          <Kpi label="Open rate" value={post.stats?.openRate ?? 0} suffix="%" tone="mint" />
          <Kpi label="Click rate" value={post.stats?.clickRate ?? 0} suffix="%" tone="lilac" />
        </div>
        {post.results && post.results.length > 1 && <h3>A/B subject test</h3>}
        <ul className="variants">
          {post.results?.map((v, i) => (
            <li key={i} className={post.winner === i && post.results!.length > 1 ? 'is-win' : ''}>
              {post.winner === i && post.results!.length > 1 && <span className="winner">winner</span>}
              <span className="variants__s"><b>{post.results!.length > 1 ? String.fromCharCode(65 + i) : '✉'}</b> {v.subject}</span>
              <span className="variants__bar"><span style={{ transform: `scaleX(${v.openRate / 100})` }} /></span>
              <span className="mono">{v.openRate}% opens · {v.clickRate}% clicks · {v.sent} sent</span>
            </li>
          ))}
        </ul>
        <p><Link to={`/p/${post.slug}`} className="btn btn--ink btn--sm">Open the web edition ↗</Link></p>
      </div>
    </div>
  );
}

const SEGS: [string, string][] = [['all', 'All active'], ['engaged', 'Engaged'], ['cold', 'Cold'], ['premium', 'Paid'], ['referred', 'Referred'], ['unsubscribed', 'Unsubscribed']];

function AudiencePanel({ toast }: { toast: (m: string) => void }) {
  const [seg, setSeg] = useState('all');
  const [q, setQ] = useState('');
  const [d, setD] = useState<{ total: number; counts: Record<string, number>; subscribers: Subscriber[] } | null>(null);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [csv, setCsv] = useState('email,name\nritu.bhat@example.com,Ritu\nsunil.k@example.org,Sunil\nnot-an-email');
  const load = useCallback(() => api.subscribers(seg, q).then(setD).catch(() => undefined), [seg, q]);
  useEffect(() => { const t = window.setTimeout(load, 200); return () => window.clearTimeout(t); }, [load]);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try { const r = await api.addSubscriber(email, name, 'free'); toast(r.created ? `Added ${r.subscriber.email}` : 'Already subscribed, reactivated if needed'); setEmail(''); setName(''); load(); }
    catch (x) { toast((x as Error).message); }
  };
  const doImport = async () => {
    try { const r = await api.importSubs(csv); toast(`Imported ${r.added} · ${r.existing} already there · ${r.invalid} invalid`); load(); } catch (x) { toast((x as Error).message); }
  };
  const patch = async (s: Subscriber, p: Partial<Pick<Subscriber, 'tier' | 'status'>>) => { await api.updateSubscriber(s.id, p).catch(() => undefined); load(); };
  return (
    <div>
      <div className="grid2">
        <form className="card t-honey" onSubmit={add}>
          <h2 className="card__t">Add a reader</h2>
          <div className="row2">
            <label>Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="reader@example.com" /></label>
            <label>Name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Optional" /></label>
          </div>
          <button className="btn btn--ink">Add reader</button>
        </form>
        <div className="card t-mint">
          <h2 className="card__t">Import a CSV</h2>
          <label className="sr-only" htmlFor="csv">CSV or one email per line</label>
          <textarea id="csv" rows={4} className="mono" value={csv} onChange={(e) => setCsv(e.target.value)} />
          <button type="button" className="btn btn--ink" onClick={doImport}>Import</button>
        </div>
      </div>
      <div className="card">
        <div className="segs" role="group" aria-label="Segments">
          {SEGS.map(([k, l]) => <button key={k} type="button" aria-pressed={seg === k} className={`pillbtn ${seg === k ? 'is-on' : ''}`} onClick={() => setSeg(k)}>{l} <span className="mono">{d?.counts[k] ?? '…'}</span></button>)}
        </div>
        <label className="search">Search readers<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or email" /></label>
        {!d ? <p className="mono" role="status">Loading…</p> : (
          <>
            <p className="mono">{d.total} readers{d.total > 50 ? ' · showing newest 50' : ''}</p>
            <table className="tbl">
              <caption className="sr-only">Subscribers in this segment</caption>
              <thead><tr><th scope="col">Reader</th><th scope="col">Source</th><th scope="col">Engagement</th><th scope="col">Plan</th><th scope="col">Joined</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {d.subscribers.map((s) => (
                  <tr key={s.id}>
                    <td><b>{s.name}</b><br /><span className="mono small">{s.email}</span></td>
                    <td><span className="pill">{s.source}</span>{s.referrals > 0 && <span className="mono small"> · {s.referrals} referred</span>}</td>
                    <td><span className="eng" role="img" aria-label={`Engagement ${Math.round(s.engagement * 100)} percent`}><span style={{ transform: `scaleX(${s.engagement})` }} /></span></td>
                    <td>{s.tier === 'premium' ? 'Paid' : 'Free'}</td>
                    <td className="small">{fmtDate(s.createdAt)}</td>
                    <td className="acts">
                      {s.status === 'active' ? <>
                        <button type="button" className="chipbtn" onClick={() => patch(s, { tier: s.tier === 'premium' ? 'free' : 'premium' })}>{s.tier === 'premium' ? 'Make free' : 'Upgrade'}</button>
                        <button type="button" className="chipbtn" onClick={() => patch(s, { status: 'unsubscribed' })}>Unsubscribe</button>
                      </> : <button type="button" className="chipbtn" onClick={() => patch(s, { status: 'active' })}>Resubscribe</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
}

function ReferralsPanel() {
  const [r, setR] = useState<Referrals | null>(null);
  useEffect(() => { api.referrals().then(setR).catch(() => undefined); }, []);
  if (!r) return <p role="status" className="mono">Loading referrals…</p>;
  const top = r.leaders[0]?.referrals || 1;
  return (
    <div>
      <div className="kpis">
        <Kpi label="Readers via referral" value={r.referred} tone="lime" />
        <Kpi label="Share of the list" value={r.share} suffix="%" tone="honey" />
        <Kpi label="Readers who referred" value={r.referrers} tone="lilac" />
        <Kpi label="Rewards unlocked" value={r.rewardsEarned} tone="coral" />
      </div>
      <div className="grid2">
        <div className="card">
          <h2 className="card__t">Reward milestones</h2>
          <ol className="miles">
            {r.milestones.map((m) => <li key={m.referrals}><span className="miles__e" aria-hidden="true">{m.emoji}</span><b>{m.referrals} friend{m.referrals > 1 ? 's' : ''}</b><span>{m.reward}</span></li>)}
          </ol>
          <p className="fine">Subscribe from the <Link to="/p">web edition</Link>, then open your referral link in another tab to watch a referral land here.</p>
        </div>
        <div className="card">
          <h2 className="card__t">Top referrers</h2>
          <ol className="leaders">
            {r.leaders.map((l, i) => (
              <li key={l.id}>
                <span className="leaders__rank">{i + 1}</span>
                <span className="leaders__n"><b>{l.name}</b><span className="mono small">{l.progress.next ? `${l.progress.toNext} to ${l.progress.next.emoji}` : 'all rewards'}</span></span>
                <span className="leaders__bar"><span style={{ transform: `scaleX(${l.referrals / top})` }} /></span>
                <span className="mono">{l.referrals}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
