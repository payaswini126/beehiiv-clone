import { DatabaseSync } from 'node:sqlite';
import { seedWorkspace } from './seed.js';

let db: DatabaseSync | null = null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS publications (ws TEXT PRIMARY KEY, name TEXT NOT NULL, tagline TEXT NOT NULL, sender TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS subscribers (id TEXT PRIMARY KEY, ws TEXT NOT NULL, email TEXT NOT NULL, name TEXT NOT NULL, tier TEXT NOT NULL,
  status TEXT NOT NULL, source TEXT NOT NULL, referrer_id TEXT, ref_code TEXT NOT NULL, engagement REAL NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS posts (id TEXT PRIMARY KEY, ws TEXT NOT NULL, slug TEXT NOT NULL, title TEXT NOT NULL, subtitle TEXT NOT NULL,
  blocks TEXT NOT NULL, status TEXT NOT NULL, audience TEXT NOT NULL, subjects TEXT NOT NULL, results TEXT, winner INTEGER,
  sent_at INTEGER, created_at INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS subs_email ON subscribers (ws, email);
CREATE INDEX IF NOT EXISTS posts_ws ON posts (ws, created_at);
`;

/** SQLite lives in /tmp (the only writable path on Vercel); HIVELET_DB overrides it (tests use :memory:). */
export function getDb(): DatabaseSync {
  if (db) return db;
  db = new DatabaseSync(process.env.HIVELET_DB || '/tmp/hivelet.sqlite');
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);
  return db;
}

export function ensureWorkspace(ws: string): void {
  const d = getDb();
  if (!d.prepare('SELECT ws FROM publications WHERE ws = ?').get(ws)) seedWorkspace(d, ws);
}

export function resetWorkspace(ws: string): void {
  const d = getDb();
  for (const t of ['posts', 'subscribers', 'publications']) d.prepare(`DELETE FROM ${t} WHERE ws = ?`).run(ws);
  seedWorkspace(d, ws);
}
