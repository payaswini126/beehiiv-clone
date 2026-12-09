import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Nav from '../components/Nav';
import SubscribeBox from '../components/SubscribeBox';
import { api, fmtDate, type Publication as Pub } from '../lib/api';

export default function Publication() {
  const [d, setD] = useState<{ publication: Pub; subscribers: number; posts: { slug: string; title: string; subtitle: string; sentAt: number }[] } | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api.publicHome().then((x) => { setD(x); document.title = `${x.publication.name} · a Hivelet newsletter`; }).catch((e: Error) => setErr(e.message));
  }, []);
  return (
    <div className="paper">
      <Nav tone="light" />
      <main className="pub">
        {err && <p role="alert">{err}</p>}
        {!d ? <p role="status" className="mono">Loading the publication…</p> : (
          <>
            <header className="pub__head">
              <p className="hud-label">WEB EDITION · {d.subscribers} READERS</p>
              <h1 className="pub__title">{d.publication.name}</h1>
              <p className="pub__tag serif">{d.publication.tagline}</p>
            </header>
            <SubscribeBox />
            <h2 className="pub__h2">Past issues</h2>
            <ul className="issues">
              {d.posts.map((p, i) => (
                <li key={p.slug} className="issue">
                  <Link to={`/p/${p.slug}`} className={`t-${['honey', 'lime', 'lilac', 'mint', 'coral'][i % 5]}`}><span className="mono">{fmtDate(p.sentAt)}</span><h3>{p.title}</h3><p>{p.subtitle}</p><span className="issue__go" aria-hidden="true">Read →</span></Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}
