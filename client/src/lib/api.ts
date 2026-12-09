import { syncFetch } from './wsync';

export type Block = { type: 'heading' | 'paragraph' | 'quote' | 'button' | 'divider'; text?: string; url?: string };
export interface Variant { subject: string; sent: number; opens: number; clicks: number; openRate: number; clickRate: number }
export interface Stats { sent: number; opens: number; clicks: number; openRate: number; clickRate: number }
export interface Post {
  id: string; slug: string; title: string; subtitle: string; blocks: Block[]; status: 'draft' | 'sent'; audience: 'all' | 'free' | 'premium';
  subjects: string[]; results: Variant[] | null; winner: number | null; sentAt: number | null; createdAt: number; stats: Stats | null;
}
export interface Publication { name: string; tagline: string; sender: string }
export interface Overview {
  publication: Publication; subscribers: number; premium: number; unsubscribed: number; added30: number; openRate: number; clickRate: number;
  series: { date: string; total: number; added: number }[]; sources: { name: string; n: number }[];
  recent: { id: string; title: string; sentAt: number; stats: Stats }[];
}
export interface Subscriber { id: string; email: string; name: string; tier: 'free' | 'premium'; status: 'active' | 'unsubscribed'; source: string; refCode: string; engagement: number; createdAt: number; referrals: number }
export interface Milestone { referrals: number; reward: string; emoji: string }
export interface Progress { earned: Milestone[]; next: Milestone | null; toNext: number }
export interface Referrals { milestones: Milestone[]; referred: number; share: number; referrers: number; rewardsEarned: number; leaders: (Subscriber & { progress: Progress })[] }
export interface SubjectScore { score: number; tips: string[]; boost: number }

function workspaceId(): string {
  const KEY = 'hivelet-workspace';
  let id = localStorage.getItem(KEY);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(KEY, id); }
  return id;
}

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await syncFetch(url, {
    method,
    headers: { 'x-workspace-id': workspaceId(), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  overview: () => call<Overview>('GET', '/api/overview'),
  posts: () => call<{ posts: Post[] }>('GET', '/api/posts'),
  createPost: (p: { title: string; subtitle?: string; blocks?: Block[] }) => call<{ post: Post }>('POST', '/api/posts', p),
  updatePost: (id: string, p: Partial<Pick<Post, 'title' | 'subtitle' | 'blocks' | 'subjects'>>) => call<{ post: Post }>('PATCH', `/api/posts/${id}`, p),
  deletePost: (id: string) => call<void>('DELETE', `/api/posts/${id}`),
  send: (id: string, subjects: string[], audience: Post['audience']) => call<{ post: Post }>('POST', `/api/posts/${id}/send`, { subjects, audience }),
  score: (subject: string) => call<SubjectScore>('POST', '/api/subject-score', { subject }),
  subscribers: (segment: string, q: string) => call<{ total: number; counts: Record<string, number>; subscribers: Subscriber[] }>('GET', `/api/subscribers?segment=${segment}&q=${encodeURIComponent(q)}`),
  addSubscriber: (email: string, name: string, tier: 'free' | 'premium') => call<{ subscriber: Subscriber; created: boolean }>('POST', '/api/subscribers', { email, name, tier }),
  importSubs: (text: string) => call<{ added: number; existing: number; invalid: number }>('POST', '/api/subscribers/import', { text }),
  updateSubscriber: (id: string, p: Partial<Pick<Subscriber, 'tier' | 'status'>>) => call<{ subscriber: Subscriber }>('PATCH', `/api/subscribers/${id}`, p),
  referrals: () => call<Referrals>('GET', '/api/referrals'),
  publicHome: () => call<{ publication: Publication; subscribers: number; posts: { slug: string; title: string; subtitle: string; sentAt: number }[] }>('GET', '/api/public'),
  publicPost: (slug: string) => call<{ publication: Publication; post: { title: string; subtitle: string; blocks: Block[]; sentAt: number; slug: string } }>('GET', `/api/public/posts/${encodeURIComponent(slug)}`),
  subscribe: (email: string, name: string, ref?: string) => call<{ created: boolean; refCode: string; referredBy: string | null; progress: Progress }>('POST', '/api/public/subscribe', { email, name, ref }),
  reset: () => call<{ ok: true }>('POST', '/api/reset'),
};

export const fmtDate = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
