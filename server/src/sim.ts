/** Pure, deterministic helpers for Hivelet: subject-line scoring, send simulation, referral rewards, CSV import. */

export type Block = { type: 'heading' | 'paragraph' | 'quote' | 'button' | 'divider'; text?: string; url?: string };

/** FNV-1a hash mapped to [0, 1): the same subscriber + post always gets the same outcome. */
export function unit(key: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0) / 4294967296;
}

export interface SubjectScore { score: number; tips: string[]; boost: number }

/** Scores a subject line 0-100 with simple, explainable rules, and returns the open-rate boost it implies. */
export function scoreSubject(subject: string): SubjectScore {
  const s = subject.trim();
  const tips: string[] = [];
  let boost = 0;
  const len = s.length;
  if (len === 0) return { score: 0, tips: ['Write a subject line'], boost: -0.2 };
  if (len >= 28 && len <= 55) boost += 0.04; else tips.push(len < 28 ? 'A little longer (28-55 characters) usually opens better' : 'Trim it under 55 characters so it is not cut off');
  if (/\{\{\s*name\s*\}\}/i.test(s)) boost += 0.03; else tips.push('Try {{name}} to personalise it');
  if (/\?/.test(s)) boost += 0.015;
  if (/\p{Extended_Pictographic}/u.test(s)) boost += 0.01;
  if (/\d/.test(s)) boost += 0.015;
  const shouty = (s.match(/\b[A-Z]{4,}\b/g) ?? []).length;
  if (shouty) { boost -= 0.05; tips.push('Skip the ALL CAPS words'); }
  if (/!{2,}/.test(s)) { boost -= 0.03; tips.push('One exclamation mark is plenty'); }
  if (/\b(free|winner|act now|guarantee|100%)\b/i.test(s)) { boost -= 0.04; tips.push('Spammy words like "free" can land in promotions or spam'); }
  const score = Math.max(0, Math.min(100, Math.round(62 + boost * 400)));
  return { score, tips: tips.slice(0, 3), boost };
}

export interface Recipient { id: string; engagement: number; name: string }
export interface VariantResult { subject: string; sent: number; opens: number; clicks: number; openRate: number; clickRate: number }

/** Simulates a send. With two subjects, recipients alternate A/B and the higher open rate wins. */
export function simulateSend(postId: string, recipients: Recipient[], subjects: string[], hasButton: boolean): { variants: VariantResult[]; winner: number } {
  const variants = subjects.map((subject) => ({ subject, sent: 0, opens: 0, clicks: 0, openRate: 0, clickRate: 0 }));
  const boosts = subjects.map((s) => scoreSubject(s).boost);
  const sorted = [...recipients].sort((a, b) => unit(a.id + postId) - unit(b.id + postId));
  sorted.forEach((r, i) => {
    const v = i % subjects.length;
    variants[v].sent++;
    const pOpen = Math.max(0.02, Math.min(0.97, 0.18 + 0.62 * r.engagement + boosts[v]));
    if (unit(`${postId}:${r.id}:open`) < pOpen) {
      variants[v].opens++;
      const pClick = (0.1 + 0.14 * r.engagement) * (hasButton ? 1.4 : 1);
      if (unit(`${postId}:${r.id}:click`) < pClick) variants[v].clicks++;
    }
  });
  for (const v of variants) { v.openRate = pct(v.opens, v.sent); v.clickRate = pct(v.clicks, v.sent); }
  let winner = 0;
  variants.forEach((v, i) => { if (v.openRate > variants[winner].openRate) winner = i; });
  return { variants, winner };
}

export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);

export const MILESTONES = [
  { referrals: 1, reward: 'Seed packet of the month', emoji: '🌱' },
  { referrals: 3, reward: 'Printable balcony planner', emoji: '🗓️' },
  { referrals: 5, reward: 'A month of the paid edition', emoji: '🍯' },
  { referrals: 10, reward: 'Pollen Post tote bag', emoji: '👜' },
];

/** Next milestone and progress for a subscriber with `n` referrals. */
export function rewardProgress(n: number) {
  const earned = MILESTONES.filter((m) => n >= m.referrals);
  const next = MILESTONES.find((m) => n < m.referrals) ?? null;
  return { earned, next, toNext: next ? next.referrals - n : 0 };
}

const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/i;
export const isEmail = (e: string) => EMAIL_RE.test(e.trim());

/** Parses pasted CSV or one-per-line text into { email, name } rows, de-duplicated, invalid lines counted. */
export function parseImport(text: string): { rows: { email: string; name: string }[]; invalid: number } {
  const rows: { email: string; name: string }[] = [];
  const seen = new Set<string>();
  let invalid = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^email\b/i.test(line)) continue;
    const cells = line.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ''));
    const email = cells.find((c) => isEmail(c))?.toLowerCase();
    if (!email) { invalid++; continue; }
    if (seen.has(email)) continue;
    seen.add(email);
    const name = cells.find((c) => c && !isEmail(c)) ?? email.split('@')[0];
    rows.push({ email, name: name.slice(0, 40) });
  }
  return { rows, invalid };
}

/** URL-safe slug from a title. */
export const slugify = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'post';

/** Short referral code. */
export const refCode = (id: string) => Math.floor(unit(`ref:${id}`) * 36 ** 6).toString(36).padStart(6, '0');
