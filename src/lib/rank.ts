// Beli-style scoring: three reaction buckets, ordered by head-to-head picks, mapped to a 0–10 score.
export type Bucket = 'love' | 'fine' | 'meh';
export const BUCKETS: Record<Bucket, { label: string; hi: number; lo: number }> = {
  love: { label: 'Loved it', hi: 10, lo: 6.8 },
  fine: { label: 'It was fine', hi: 6.7, lo: 3.4 },
  meh: { label: "Didn't like it", hi: 3.3, lo: 0 },
};
export const ORDER: Bucket[] = ['love', 'fine', 'meh'];

export type RankRow = {
  id: string; user_id: string; tmdb_id: number; media_type: 'movie' | 'tv'; title: string;
  poster_path: string | null; year: string | null; bucket: Bucket; sort_key: number;
  watched_on: string | null; watched_where: string | null; created_at: string;
};
export const keyOf = (x: { tmdb_id: number; media_type: string }) => `${x.media_type}:${x.tmdb_id}`;

/** One person's rankings, best first, each with its score. */
export function scored(rows: RankRow[]) {
  const out: (RankRow & { score: number })[] = [];
  for (const b of ORDER) {
    const list = rows.filter((r) => r.bucket === b).sort((x, y) => x.sort_key - y.sort_key);
    const { hi, lo } = BUCKETS[b];
    list.forEach((r, i) => out.push({ ...r, score: Math.round((hi - ((hi - lo) * i) / list.length) * 10) / 10 }));
  }
  return out;
}

export const scoreMap = (rows: RankRow[]) => new Map(scored(rows).map((r) => [keyOf(r), r.score]));
export const bucketOfScore = (s: number): Bucket => (s >= 6.8 ? 'love' : s >= 3.4 ? 'fine' : 'meh');

/** Sort key that slots a new title in at `index` of an already-sorted bucket list. */
export function keyAt(sorted: { sort_key: number }[], index: number) {
  const prev = sorted[index - 1]?.sort_key;
  const next = sorted[index]?.sort_key;
  if (prev === undefined && next === undefined) return 0;
  if (prev === undefined) return next! - 1;
  if (next === undefined) return prev + 1;
  return (prev + next) / 2;
}

/** Taste match 0–100 from titles you both ranked. */
export function tasteMatch(a: RankRow[], b: RankRow[]) {
  const sa = scoreMap(a), sb = scoreMap(b);
  const shared = [...sa.keys()].filter((k) => sb.has(k));
  if (!shared.length) return { pct: null as number | null, shared: 0, split: null as string | null };
  const diff = shared.map((k) => Math.abs(sa.get(k)! - sb.get(k)!));
  const split = shared[diff.indexOf(Math.max(...diff))];
  return { pct: Math.round(100 - (diff.reduce((x, y) => x + y, 0) / shared.length) * 10), shared: shared.length, split };
}

/** Deterministic shuffle so both partners get the same Reel Deal matchups each day. */
export function seeded<T>(arr: T[], seed: string) {
  let h = 7;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0;
  const rnd = () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function ago(iso: string) {
  const m = (Date.now() - new Date(iso).getTime()) / 60000;
  if (m < 1) return 'now';
  if (m < 60) return `${Math.round(m)}m`;
  if (m < 1440) return `${Math.round(m / 60)}h`;
  if (m < 10080) return `${Math.round(m / 1440)}d`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
