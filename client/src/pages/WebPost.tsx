import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Nav from '../components/Nav';
import SubscribeBox from '../components/SubscribeBox';
import EmailBody from '../components/EmailBody';
import { api, fmtDate, type Block, type Publication } from '../lib/api';

export default function WebPost() {
  const { slug = '' } = useParams();
  const [d, setD] = useState<{ publication: Publication; post: { title: string; subtitle: string; blocks: Block[]; sentAt: number } } | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api.publicPost(slug).then((x) => { setD(x); document.title = `${x.post.title} · ${x.publication.name}`; }).catch((e: Error) => setErr(e.message));
  }, [slug]);
  return (
    <div className="paper">
      <Nav tone="light" />
      <main className="pub pub--post">
        <p><Link to="/p" className="back">← All issues</Link></p>
        {err && <><h1 className="pub__title">Issue not found</h1><p role="alert">{err}. It may still be a draft.</p></>}
        {d && (
          <article>
            <p className="hud-label">{d.publication.name.toUpperCase()} · {fmtDate(d.post.sentAt)}</p>
            <h1 className="pub__title pub__title--post">{d.post.title}</h1>
            <p className="pub__tag serif">{d.post.subtitle}</p>
            <EmailBody blocks={d.post.blocks} />
          </article>
        )}
        <SubscribeBox />
      </main>
    </div>
  );
}
