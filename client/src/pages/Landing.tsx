import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Nav from '../components/Nav';
import Marquee from '../components/Marquee';
import HiveHero from '../components/HiveHero';
import TextEffect from '../components/TextEffect';
import { useCountUp, useReveal } from '../lib/motion';
import { api, type Overview } from '../lib/api';

const FEATURES = [
  { tone: 'honey', n: '01', title: 'A block editor that feels like paper', body: 'Headings, paragraphs, pull quotes, buttons and dividers. Reorder blocks and watch the email preview update.', big: true },
  { tone: 'lime', n: '02', title: 'Subject line meter', body: 'Every keystroke is scored on length, personalisation and spam words, with tips you can act on.' },
  { tone: 'lilac', n: '03', title: 'A/B subject tests', body: 'Write two subjects, the list is split in half, and the higher open rate wins.' },
  { tone: 'mint', n: '04', title: 'Segments that matter', body: 'Engaged, cold, premium and referred readers, searchable, with CSV import.' },
  { tone: 'coral', n: '05', title: 'Referral rewards', body: 'Every reader gets a link. Milestones at 1, 3, 5 and 10 friends hand out rewards on their own.' },
  { tone: 'cream', n: '06', title: 'A web edition for every issue', body: 'Each send gets a public page with a subscribe box, so old issues keep finding new readers.' },
];
const LOOP = [
  ['Write', 'Draft in blocks, score your subject line, pick an audience.'],
  ['Send', 'Split-test two subjects. Opens and clicks come back per variant.'],
  ['Share', 'Readers forward their personal referral link from the web edition.'],
  ['Reward', 'Milestones unlock seed packets, planners and paid months automatically.'],
];

function Stat({ label, value, suffix = '' }: { label: string; value: number; suffix?: string }) {
  const v = useCountUp(value, 1200);
  return <div className="stat"><span className="stat__v">{suffix ? v.toFixed(1) : Math.round(v)}{suffix}</span><span className="stat__l">{label}</span></div>;
}

export default function Landing() {
  useReveal();
  const [hud, setHud] = useState('LAT 12.9716 · LNG 77.5946');
  const onHud = useCallback((s: string) => setHud(s), []);
  const [o, setO] = useState<Overview | null>(null);
  useEffect(() => { api.overview().then(setO).catch(() => undefined); }, []);
  return (
    <div className="landing">
      <a className="skip" href="#main">Skip to content</a>
      <Nav />
      <main id="main">
        <section className="hero">
          <HiveHero onHud={onHud} />
          <div className="hud hud--tl"><span>⬢ HIVELET</span><span>ISSUE NO.012 · 2026 EDITION</span></div>
          <div className="hud hud--tr"><span>{hud}</span><span>SWARM STATUS: BUZZING</span></div>
          <div className="hero__copy">
            <p className="eyebrow">the newsletter platform for small, growing lists</p>
            <h1 className="hero__title"><TextEffect text="Write it." /> <TextEffect text="Send it." delay={0.12} /> <span className="serif"><TextEffect text="Watch it swarm." delay={0.24} /></span></h1>
            <p className="hero__sub">Hivelet is a newsletter studio with a block editor, A/B subject tests, reader segments and a referral program that pays readers back in rewards.</p>
            <div className="hero__ctas">
              <Link to="/dashboard" className="btn btn--honey btn--lg">Start writing, free →</Link>
              <Link to="/p" className="btn btn--line btn--lg">Read a demo issue</Link>
            </div>
          </div>
          <aside className="mail" aria-label="Example send report">
            <p className="mail__k">SEND REPORT · A/B</p>
            <p className="mail__s"><b>A</b> Why does my curry leaf plant sulk?</p>
            <div className="mail__bar"><span style={{ width: '60%' }} /></div>
            <p className="mail__s"><b>B</b> Curry leaf plant looking sad? 3 fixes</p>
            <div className="mail__bar mail__bar--b"><span style={{ width: '58%' }} /></div>
            <p className="mail__win">Winner: A · 60% opens</p>
          </aside>
          <span className="sticker sticker--a">0% fees on<br />paid editions*</span>
          <div className="hud hud--bl"><span>DIRECTIONS:</span><span>1. MOVE TO LEAD THE SWARM · 2. CLICK OR DRAG TO SCATTER · 3. SCROLL TO SEND</span></div>
          <a href="#story" className="scroll-cue"><span>Scroll to continue</span><i aria-hidden="true">↓</i></a>
        </section>

        <Marquee items={['write in blocks', 'score your subject', 'split-test', 'segment readers', 'reward referrals', 'publish to the web']} />

        <section className="story" id="story">
          <p className="hud-label" data-reveal>PAGE 02 · THE PROBLEM</p>
          <h2 className="story__title" data-reveal>Most newsletters stall at a few hundred readers. Not because the writing is <span className="serif">bad</span>.</h2>
          <div className="story__cols">
            <p data-reveal style={{ '--d': '80ms' } as React.CSSProperties}>Writers guess at subject lines, send to everyone at once, and hope readers forward the email. The tools for testing and growth sit in three other apps.</p>
            <p data-reveal style={{ '--d': '160ms' } as React.CSSProperties}>Hivelet puts the whole loop in one place: write, test, send, publish, and reward the readers who bring their friends.</p>
          </div>
        </section>

        <section className="features" id="features" aria-labelledby="features-title">
          <p className="hud-label" data-reveal>PAGE 03 · WHAT IS INSIDE</p>
          <h2 id="features-title" className="section-title" data-reveal>Six tools, one <span className="serif">hive</span></h2>
          <div className="bento">
            {FEATURES.map((f, i) => (
              <article key={f.n} className={`tile t-${f.tone} ${f.big ? 'tile--big' : ''}`} data-reveal style={{ '--d': `${i * 70}ms` } as React.CSSProperties}>
                <span className="tile__n">{f.n}</span><h3>{f.title}</h3><p>{f.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="loop" aria-labelledby="loop-title">
          <div className="loop__sticky">
            <p className="hud-label">PAGE 04 · THE GROWTH LOOP</p>
            <h2 id="loop-title" className="section-title">Four steps that <span className="serif">compound</span></h2>
            <Link to="/dashboard" className="btn btn--ink">Run the loop in the demo</Link>
          </div>
          <ol className="loop__steps">
            {LOOP.map(([t, b], i) => <li key={t} className="step wipe" data-reveal><span className="step__n">0{i + 1}</span><h3>{t}</h3><p>{b}</p></li>)}
          </ol>
        </section>

        <section className="stats" aria-labelledby="stats-title">
          <p className="hud-label" data-reveal>PAGE 05 · LIVE FROM THE DEMO PUBLICATION</p>
          <h2 id="stats-title" className="section-title" data-reveal>The Pollen Post, <span className="serif">right now</span></h2>
          {o ? (
            <div className="stats__row" data-reveal>
              <Stat label="active readers" value={o.subscribers} />
              <Stat label="joined in 30 days" value={o.added30} />
              <Stat label="average open rate" value={o.openRate} suffix="%" />
              <Stat label="average click rate" value={o.clickRate} suffix="%" />
            </div>
          ) : <p className="mono">Loading live numbers…</p>}
          <p className="fine">Synthetic demo readers; numbers come straight from this site&apos;s API.</p>
        </section>

        <section className="cta">
          <h2 className="cta__title" data-reveal>Your next issue deserves a <span className="serif">bigger</span> hive.</h2>
          <Link to="/dashboard" className="btn btn--ink btn--lg">Open the dashboard →</Link>
        </section>
      </main>
      <footer className="footer">
        <p>Hivelet is an educational clone inspired by <a href="https://www.beehiiv.com" rel="noopener">beehiiv</a>, found on <a href="https://arrfounder.com/" rel="noopener">Arrfounder</a>. Own code, copy and design; not affiliated. *Demo copy, nothing is charged.</p>
        <p>Built by <a href="https://payaswini-portfolio-seven.vercel.app/">Payaswini N</a> · <a href="https://github.com/payaswini126/beehiiv-clone">Source on GitHub</a></p>
      </footer>
    </div>
  );
}
