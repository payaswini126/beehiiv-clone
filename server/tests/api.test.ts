import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { parseImport, rewardProgress, scoreSubject, simulateSend, slugify } from '../src/sim.js';

process.env.HIVELET_DB = ':memory:';
let app: import('express').Express;
beforeAll(async () => { app = (await import('../src/app.js')).default; });
const H = { 'x-workspace-id': 'test-workspace-1' };

describe('sim helpers', () => {
  it('scores subject lines with explainable rules', () => {
    const good = scoreSubject('{{name}}, 3 herbs that love the monsoon?');
    const bad = scoreSubject('FREE SEEDS!!! ACT NOW');
    expect(good.score).toBeGreaterThan(bad.score);
    expect(bad.tips.length).toBeGreaterThan(0);
  });
  it('simulates deterministic A/B sends', () => {
    const r = Array.from({ length: 200 }, (_, i) => ({ id: `s${i}`, engagement: (i % 10) / 10, name: 'x' }));
    const a = simulateSend('p1', r, ['{{name}}, 3 herbs that love the monsoon?', 'FREE SEEDS!!! ACT NOW'], true);
    const b = simulateSend('p1', r, ['{{name}}, 3 herbs that love the monsoon?', 'FREE SEEDS!!! ACT NOW'], true);
    expect(a).toEqual(b);
    expect(a.variants[0].sent + a.variants[1].sent).toBe(200);
    expect(a.winner).toBe(0);
  });
  it('parses imports and rewards', () => {
    const p = parseImport('email,name\nasha@example.com,Asha\nnot-an-email\nASHA@example.com\nravi@example.org');
    expect(p.rows.map((r) => r.email)).toEqual(['asha@example.com', 'ravi@example.org']); expect(p.invalid).toBe(1);
    expect(rewardProgress(4).next?.referrals).toBe(5); expect(rewardProgress(4).earned).toHaveLength(2);
    expect(slugify('Seed swap: Saturday!')).toBe('seed-swap-saturday');
  });
});

describe('api', () => {
  it('health and overview', async () => {
    expect((await request(app).get('/api/health')).body.ok).toBe(true);
    const o = await request(app).get('/api/overview').set(H);
    expect(o.body.subscribers).toBeGreaterThan(200); expect(o.body.series).toHaveLength(30); expect(o.body.openRate).toBeGreaterThan(0);
  });
  it('writes and sends an A/B post', async () => {
    const c = await request(app).post('/api/posts').set(H).send({ title: 'Herbs for shade', blocks: [{ type: 'paragraph', text: 'Mint loves it.' }, { type: 'button', text: 'Read', url: 'https://x.example.com' }] });
    expect(c.status).toBe(201);
    const s = await request(app).post(`/api/posts/${c.body.post.id}/send`).set(H).send({ subjects: ['{{name}}, 3 herbs that grow in shade?', 'HERBS!!!'], audience: 'all' });
    expect(s.body.post.status).toBe('sent'); expect(s.body.post.results).toHaveLength(2); expect(s.body.post.winner).toBe(0);
    expect((await request(app).post(`/api/posts/${c.body.post.id}/send`).set(H).send({ subjects: ['again and again'] })).status).toBe(409);
    const pubPost = await request(app).get('/api/public/posts/herbs-for-shade').set(H); expect(pubPost.body.post.title).toBe('Herbs for shade');
  });
  it('subscribes with a referral code and credits the referrer', async () => {
    const before = await request(app).get('/api/referrals').set(H);
    const a = await request(app).post('/api/public/subscribe').set(H).send({ email: 'new.reader@example.com', name: 'New Reader' });
    expect(a.status).toBe(201);
    const b = await request(app).post('/api/public/subscribe').set(H).send({ email: 'friend@example.com', ref: a.body.refCode });
    expect(b.body.referredBy).toBe('New Reader');
    const after = await request(app).get('/api/referrals').set(H);
    expect(after.body.referred).toBe(before.body.referred + 1);
    expect((await request(app).post('/api/public/subscribe').set(H).send({ email: 'nope' })).status).toBe(400);
  });
  it('imports, segments and unsubscribes', async () => {
    const im = await request(app).post('/api/subscribers/import').set(H).send({ text: 'a1@example.com\nb2@example.com,Bee\nbad' });
    expect(im.body).toEqual({ added: 2, existing: 0, invalid: 1 });
    const seg = await request(app).get('/api/subscribers?segment=engaged').set(H);
    expect(seg.body.subscribers.every((s: { engagement: number }) => s.engagement >= 0.6)).toBe(true);
    const id = seg.body.subscribers[0].id;
    const u = await request(app).patch(`/api/subscribers/${id}`).set(H).send({ status: 'unsubscribed' }); expect(u.body.subscriber.status).toBe('unsubscribed');
  });
});
