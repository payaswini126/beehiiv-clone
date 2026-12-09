import { useState } from 'react';
import { api, type Progress } from '../lib/api';

/** Public subscribe form. Reads ?ref= from the URL and shows the new reader their own referral link. */
export default function SubscribeBox() {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<{ refCode: string; referredBy: string | null; created: boolean; progress: Progress } | null>(null);
  const ref = new URLSearchParams(window.location.search).get('ref') ?? undefined;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { setDone(await api.subscribe(email, name, ref)); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  const link = done ? `${window.location.origin}/p?ref=${done.refCode}` : '';
  return (
    <section className="subbox" aria-labelledby="subbox-title">
      {!done ? (
        <form onSubmit={submit}>
          <h2 id="subbox-title">Get the next issue</h2>
          <p>One letter a week. Unsubscribe any time.{ref ? ' A friend sent you, nice.' : ''}</p>
          <div className="subbox__row">
            <label className="sr-only" htmlFor="sb-name">First name</label>
            <input id="sb-name" placeholder="First name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="given-name" />
            <label className="sr-only" htmlFor="sb-email">Email address</label>
            <input id="sb-email" type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <button className="btn btn--ink" disabled={busy}>{busy ? 'Joining…' : 'Subscribe'}</button>
          </div>
          {err && <p className="err" role="alert">{err}</p>}
        </form>
      ) : (
        <div role="status">
          <h2 id="subbox-title">{done.created ? 'You are in 🐝' : 'Welcome back 🐝'}</h2>
          {done.referredBy && <p>{done.referredBy} just earned a referral for bringing you.</p>}
          <p>Share your link. {done.progress.next ? `${done.progress.toNext} friend${done.progress.toNext > 1 ? 's' : ''} to unlock ${done.progress.next.emoji} ${done.progress.next.reward}.` : 'You unlocked every reward!'}</p>
          <div className="subbox__row"><label className="sr-only" htmlFor="sb-link">Your referral link</label><input id="sb-link" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn btn--ink" onClick={() => navigator.clipboard?.writeText(link)}>Copy link</button></div>
        </div>
      )}
    </section>
  );
}
