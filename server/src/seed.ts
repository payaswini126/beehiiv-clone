import type { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { refCode, simulateSend, slugify, unit, type Block } from './sim.js';

const FIRST = ['Aanya', 'Rohan', 'Meera', 'Kabir', 'Ishita', 'Vikram', 'Diya', 'Arjun', 'Nisha', 'Farhan', 'Leela', 'Sameer', 'Tara', 'Neel', 'Priya', 'Omar', 'Kavya', 'Dev', 'Sana', 'Rahul', 'Anjali', 'Zoya', 'Karthik', 'Mira'];
const LAST = ['Rao', 'Shetty', 'Iyer', 'Menon', 'Khan', 'Gowda', 'Nair', 'Das', 'Pai', 'Reddy', 'Bose', 'Kamath', 'Hegde', 'Joshi'];
const DOMAINS = ['example.com', 'example.org', 'mail.example.net'];

export const POSTS: { title: string; subtitle: string; subjects: string[]; daysAgo: number; blocks: Block[] }[] = [
  { title: 'Tomatoes in a 12-inch pot? Yes, really', subtitle: 'The three varieties that fruit on a Bengaluru balcony', subjects: ['Tomatoes in a 12-inch pot? Yes, really 🍅', 'Grow TOMATOES on your balcony!!'], daysAgo: 22,
    blocks: [{ type: 'paragraph', text: 'Most balcony tomato guides assume a garden bed. Here is what worked in a west-facing 12-inch pot this season.' }, { type: 'heading', text: 'Pick a compact variety' }, { type: 'paragraph', text: 'Cherry and determinate types stay under a metre and fruit in about 70 days.' }, { type: 'button', text: 'Read the full grow log', url: 'https://pollen.example.com/tomato-log' }] },
  { title: 'The monsoon fungus checklist', subtitle: 'Five things to check every Sunday until October', subjects: ['{{name}}, your monsoon fungus checklist'], daysAgo: 15,
    blocks: [{ type: 'paragraph', text: 'Humidity is lovely for ferns and terrible for basil. Five quick checks keep leaves clean.' }, { type: 'quote', text: 'Water the soil, not the leaves. Your basil will thank you.' }, { type: 'divider' }, { type: 'paragraph', text: 'Next week: why your curry leaf plant sulks after rain.' }] },
  { title: 'Why your curry leaf plant sulks', subtitle: 'Iron, sun and a little patience', subjects: ['Why does my curry leaf plant sulk?', 'Curry leaf plant looking sad? Here are 3 fixes'], daysAgo: 8,
    blocks: [{ type: 'paragraph', text: 'Yellow leaves after rain usually mean wet feet and low iron. Here is the fix in three steps.' }, { type: 'heading', text: 'Step 1: drainage first' }, { type: 'paragraph', text: 'Lift the pot onto feet and add a handful of coarse sand to the top layer.' }, { type: 'button', text: 'Download the care card', url: 'https://pollen.example.com/curry-leaf' }] },
  { title: 'Seed swap this Saturday in Cubbon Park', subtitle: 'Bring a packet, take a packet', subjects: ['Seed swap this Saturday: bring 1 packet, take 1'], daysAgo: 2,
    blocks: [{ type: 'paragraph', text: 'Our first reader meet-up. Bring any seeds you saved this year and swap them with other balcony gardeners.' }, { type: 'button', text: 'Save your spot', url: 'https://pollen.example.com/seed-swap' }] },
];

/** Seeds one workspace: The Pollen Post with ~260 synthetic subscribers, 4 sent posts with real simulated stats, 1 draft. */
export function seedWorkspace(db: DatabaseSync, ws: string): void {
  const now = Date.now();
  const DAY = 86_400_000;
  db.exec('BEGIN');
  try {
    db.prepare('INSERT INTO publications (ws, name, tagline, sender, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(ws, 'The Pollen Post', 'A weekly letter for balcony gardeners in Bengaluru', 'Leela from The Pollen Post', now - 95 * DAY);
    const ins = db.prepare(`INSERT INTO subscribers (id, ws, email, name, tier, status, source, referrer_id, ref_code, engagement, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    const ids: string[] = [];
    const total = 262;
    for (let i = 0; i < total; i++) {
      const id = `${ws.slice(0, 8)}-s${i}`;
      const r = (k: string) => unit(`${id}:${k}`);
      const first = FIRST[Math.floor(r('f') * FIRST.length)]; const last = LAST[Math.floor(r('l') * LAST.length)];
      // Growth curve: more sign-ups in recent weeks.
      const age = Math.floor(Math.pow(r('age'), 1.6) * 90);
      const roll = r('src');
      const referrer = roll < 0.28 && ids.length > 10 ? ids[Math.floor(r('ref') * Math.min(ids.length, 40))] : null;
      const source = referrer ? 'referral' : roll < 0.45 ? 'recommendation' : roll < 0.55 ? 'import' : 'organic';
      ins.run(id, ws, `${first}.${last}${i}`.toLowerCase() + `@${DOMAINS[i % 3]}`, `${first} ${last}`, r('tier') < 0.12 ? 'premium' : 'free',
        r('st') < 0.04 ? 'unsubscribed' : 'active', source, referrer, refCode(id), Math.round(Math.pow(r('eng'), 0.8) * 100) / 100, now - age * DAY - Math.floor(r('t') * DAY));
      ids.push(id);
    }
    const subs = db.prepare("SELECT id, engagement, name, created_at FROM subscribers WHERE ws = ? AND status = 'active'").all(ws) as { id: string; engagement: number; name: string; created_at: number }[];
    for (const p of POSTS) {
      const id = `${ws.slice(0, 8)}-p${slugify(p.title).slice(0, 12)}`;
      const sentAt = now - p.daysAgo * DAY;
      const recips = subs.filter((s) => s.created_at < sentAt);
      const res = simulateSend(id, recips, p.subjects, p.blocks.some((b) => b.type === 'button'));
      db.prepare(`INSERT INTO posts (id, ws, slug, title, subtitle, blocks, status, audience, subjects, results, winner, sent_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'sent', 'all', ?, ?, ?, ?, ?)`)
        .run(id, ws, slugify(p.title), p.title, p.subtitle, JSON.stringify(p.blocks), JSON.stringify(p.subjects), JSON.stringify(res.variants), res.winner, sentAt, sentAt - DAY);
    }
    db.prepare(`INSERT INTO posts (id, ws, slug, title, subtitle, blocks, status, audience, subjects, results, winner, sent_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'draft', 'all', ?, NULL, NULL, NULL, ?)`).run(randomUUID(), ws, 'balcony-composting-in-a-bucket', 'Balcony composting in a bucket',
      'No smell, no flies, ready in six weeks', JSON.stringify([
        { type: 'paragraph', text: 'Kitchen scraps make the best potting mix. A 20-litre bucket and a handful of dry leaves is all you need.' },
        { type: 'heading', text: 'The 2:1 rule' },
        { type: 'paragraph', text: 'Two handfuls of dry browns for every handful of wet greens keeps it sweet-smelling.' },
        { type: 'button', text: 'Get the printable guide', url: 'https://pollen.example.com/compost' },
      ]), JSON.stringify(['{{name}}, compost on your balcony in 6 weeks']), now - 3600_000);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
