# Hivelet: an educational beehiiv clone

**Hivelet** is a working, educational clone of [beehiiv](https://www.beehiiv.com), the newsletter platform built for growth. I found beehiiv on the
[Arrfounder leaderboard](https://arrfounder.com/) (founders with verified ARR), through its team lead Tyler Denk (#23, ~$23M ARR, checked 2026-12-09).

> **Educational clone.** Built by Payaswini N to learn how a newsletter platform works end to end. All code, copy, illustrations and the
> "Hivelet" brand are my own. No beehiiv logos, images, text or trademarks are used, and this project is not affiliated with beehiiv.

## What the original does
beehiiv lets creators and publishers write newsletters in a drag-and-drop editor, host a website for them, grow subscribers with a built-in
referral program and recommendations, segment and A/B test sends, and earn through ads and paid subscriptions.

## What this clone does
| Feature | How it works here |
|---|---|
| Landing page | Interactive honeycomb hero on a canvas: hexes glow under the cursor, a swarm of "reader" bees follows it, click or drag to scatter, scroll to send them off. HUD labels, scroll cue, marquee, bento, sticky growth-loop section with clip-path wipes, live numbers pulled from the API |
| Overview | Active and paid readers, 30-day growth line, average open/click rates, where readers came from, recent sends |
| Post editor | Block editor (paragraph, heading, quote, button, divider) with drag or arrow reordering (Motion `Reorder`), autosave, live inbox + email preview with `{{name}}` merge tags |
| Subject line meter | Every subject is scored 0-100 server-side (length, personalisation, numbers/questions, ALL CAPS, `!!!`, spammy words) with concrete tips |
| A/B send | Toggle a second subject; recipients are split A/B and opens/clicks are simulated per reader (deterministic, based on their engagement and the subject score). Higher open rate wins and gets a sticker in the send report |
| Audience | Segments (engaged, cold, paid, referred, unsubscribed) with counts, search, add a reader, paste-a-CSV import (dedupes, counts invalid rows), upgrade/unsubscribe |
| Referrals | Every reader has a code. Milestones at 1, 3, 5 and 10 referrals, leaderboard with progress to the next reward |
| Web edition `/p` | Public archive of sent issues, each with its own page (`/p/:slug`), and a subscribe box. Subscribing returns your referral link; opening `/p?ref=CODE` and subscribing credits the referrer |

Seeded demo data: *The Pollen Post*, a weekly letter for balcony gardeners, with ~260 **synthetic** readers, 4 sent issues (2 A/B tests) and 1 draft.
The send simulation is a model, not real email delivery; nothing is ever emailed.

## Tech stack
- **Client:** React 19 + TypeScript + Vite, React Router, [Motion](https://motion.dev) (`Reorder`, per-word blur-in adapted from
  [motion-primitives](https://motion-primitives.com/) "text-effect", MIT), [Lenis](https://lenis.dev/) smooth scroll, Canvas 2D hero, hand-written CSS
- **Server:** Node 24 + Express + Zod, SQLite via built-in `node:sqlite` (no native module), stored in `/tmp`
- **Tests:** Vitest + Supertest (subject scoring, deterministic A/B simulation, CSV import, rewards, post → send → web edition, referral crediting, segments)
- **Hosting:** Vercel classic layout (static client + one Express function)

Design: Refero style families "Editorial magazine" + "Cinematic dark" for the landing, with paper-cream dashboards; honey, lime, coral, lilac and mint
blocks; Fraunces + Inter Tight + JetBrains Mono. The frosted shrinking pill nav and sliding-thumb segmented tabs follow common 21st.dev-style patterns,
rewritten by hand. Respects `prefers-reduced-motion` (static hive, no smooth scroll, no reveals).

## Project layout
```
client/          Vite + React app (landing, dashboard, web edition); static SEO files in client/public
server/src/      Express app (app.ts default-exports it), node:sqlite db, seed, sim (scoring, A/B, rewards, import), wsync
server/tests/    Vitest + Supertest
api/index.ts     Vercel function entry: re-exports the Express app
vercel.json      classic layout: /api/* to the function, everything else to index.html (robots.txt, sitemap.xml stay real files)
```
Each Vercel instance has its own `/tmp`, so the browser keeps a snapshot of its demo workspace and replays it to any instance that has not seen it
(`wsync`). Reloads keep your drafts, sends and readers.

## Run locally
Requires Node 24.
```bash
npm install
npm run dev:api     # Express API on http://localhost:4000 (API_PORT to change)
npm run dev:web     # Vite on http://localhost:5173, proxies /api to the API
npm test            # server tests
npm run build       # builds the client to client/dist
```
No environment variables are required. Optional: `HIVELET_DB` (SQLite path, default `/tmp/hivelet.sqlite`) and `API_PORT`.

## API
| Method | Path | What it does |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/overview` | Reader counts, 30-day growth, open/click rates, sources, recent sends |
| GET/POST | `/api/posts` | List posts or create a draft |
| GET/PATCH/DELETE | `/api/posts/:id` | Read, autosave or delete a draft |
| POST | `/api/posts/:id/send` | Send with 1 subject or an A/B pair to all/free/paid readers |
| POST | `/api/subject-score` | Score a subject line with tips |
| GET/POST | `/api/subscribers?segment=&q=` | Segment + search readers, or add one |
| POST | `/api/subscribers/import` | Import pasted CSV / one email per line |
| PATCH | `/api/subscribers/:id` | Upgrade, downgrade, unsubscribe, resubscribe |
| GET | `/api/referrals` | Milestones, leaderboard, referral share |
| GET | `/api/public`, `/api/public/posts/:slug` | Web edition archive and issue pages |
| POST | `/api/public/subscribe` | Subscribe (optional `ref` code), returns your referral code and progress |
| POST | `/api/reset` | Re-seed the demo workspace |

All requests carry an `x-workspace-id` header (a random id kept in the browser).

## Live demo
**https://beehiiv-clone.vercel.app** (to be imported on Vercel)

Vercel import settings: Project name `beehiiv-clone`, Root Directory `./`, Framework Preset `Other` (`vercel.json` sets everything),
no build, output or install overrides, no environment variables.

## SEO
Keyword title and meta description, canonical, Open Graph + Twitter card with a 1200x630 `og-image.png`, favicon + apple-touch-icon,
JSON-LD (`WebSite` + `SoftwareApplication`), crawlable landing copy in `index.html`, real `robots.txt` (text/plain) and `sitemap.xml` (application/xml).
Lighthouse (local build): SEO 100, accessibility 100 on `/`, `/dashboard` and `/p`.

## Screenshots
| Landing | Mobile |
|---|---|
| ![Hivelet landing with the honeycomb swarm hero](docs/screenshots/landing-desktop.png) | ![Landing on mobile](docs/screenshots/landing-mobile.png) |

| Overview | Editor + subject meter | A/B send report |
|---|---|---|
| ![Overview with KPI cards and growth chart](docs/screenshots/overview-desktop.png) | ![Block editor with subject line meters](docs/screenshots/editor-desktop.png) | ![A/B send report with the winner](docs/screenshots/ab-report-desktop.png) |

| Referrals | Web edition |
|---|---|
| ![Referral milestones and leaderboard](docs/screenshots/referrals-desktop.png) | ![Web edition with subscribe box and referral link](docs/screenshots/web-edition-desktop.png) |

## Credits
- Original product: [beehiiv](https://www.beehiiv.com), listed on [Arrfounder](https://arrfounder.com/)
- Built by [Payaswini N](https://payaswini-portfolio-seven.vercel.app/) · [GitHub](https://github.com/payaswini126)
- MIT licence (see `LICENSE`)
