// The Movie Database (TMDB): posters, search, where-to-watch, and "popular on" charts.
import { cfg } from './config';

const TOKEN = cfg.tmdb;
export const tmdbConfigured = TOKEN.length > 30;

export type MediaType = 'movie' | 'tv';
export type Title = {
  tmdb_id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  backdrop_path?: string | null;
  year: string;
  overview?: string;
  popularity?: number;
  genres?: string[];
  runtime?: number | null;
};
export type Provider = { provider_id: number; provider_name: string; logo_path: string };

export const img = (path?: string | null, size: 'w92' | 'w185' | 'w342' | 'w500' | 'w780' = 'w342') =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : undefined;

/** The services on the Top 10 tab (US provider ids on TMDB). */
export const SERVICES = [
  { id: 8, name: 'Netflix', color: '#E50914' },
  { id: 9, name: 'Prime Video', color: '#00A8E1' },
  { id: 1899, name: 'Max', color: '#002BE7' },
  { id: 337, name: 'Disney+', color: '#113CCF' },
  { id: 15, name: 'Hulu', color: '#1CE783' },
  { id: 350, name: 'Apple TV', color: '#555555' },
  { id: 531, name: 'Paramount+', color: '#0064FF' },
  { id: 386, name: 'Peacock', color: '#111111' },
];

/** Places you can say you watched something, besides the title's streaming services. */
export const OTHER_PLACES = ['Theater', 'Rented / bought', 'Cable / live TV', 'Blu-ray / DVD', 'Somewhere else'];

async function get(path: string, params: Record<string, string | number> = {}) {
  const q = new URLSearchParams({ language: 'en-US', ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) });
  const r = await fetch(`https://api.themoviedb.org/3${path}?${q}`, {
    headers: { Authorization: `Bearer ${TOKEN}`, accept: 'application/json' },
  });
  if (!r.ok) throw new Error(`TMDB ${r.status}`);
  return r.json();
}

export function norm(x: any, type?: MediaType): Title {
  const media_type: MediaType = type ?? (x.media_type === 'tv' ? 'tv' : 'movie');
  return {
    tmdb_id: x.id,
    media_type,
    title: x.title ?? x.name ?? 'Untitled',
    poster_path: x.poster_path ?? null,
    backdrop_path: x.backdrop_path ?? null,
    year: String(x.release_date ?? x.first_air_date ?? '').slice(0, 4),
    overview: x.overview,
    popularity: x.popularity,
    genres: x.genres?.map((g: any) => g.name),
    runtime: x.runtime ?? x.episode_run_time?.[0] ?? null,
  };
}

export async function search(query: string): Promise<Title[]> {
  const d = await get('/search/multi', { query, include_adult: 'false' });
  return d.results.filter((x: any) => x.media_type === 'movie' || x.media_type === 'tv').map((x: any) => norm(x));
}

export async function trending(): Promise<Title[]> {
  const d = await get('/trending/all/day');
  return d.results.filter((x: any) => x.media_type !== 'person').map((x: any) => norm(x));
}

export async function details(type: MediaType, id: number): Promise<Title & { providers: Provider[] }> {
  const d = await get(`/${type}/${id}`, { append_to_response: 'watch/providers' });
  const us = d['watch/providers']?.results?.US ?? {};
  const seen = new Set<number>();
  const providers: Provider[] = [...(us.flatrate ?? []), ...(us.free ?? []), ...(us.ads ?? [])].filter((p: Provider) =>
    seen.has(p.provider_id) ? false : (seen.add(p.provider_id), true),
  );
  return { ...norm(d, type), providers };
}

/** Most popular titles on a service right now (TMDB popularity among titles streaming there in the US). */
export async function topOn(providerId: number, kind: 'all' | MediaType): Promise<Title[]> {
  const q = { with_watch_providers: providerId, watch_region: 'US', with_watch_monetization_types: 'flatrate|free|ads', sort_by: 'popularity.desc' };
  const types: MediaType[] = kind === 'all' ? ['movie', 'tv'] : [kind];
  const lists = await Promise.all(types.map((t) => get(`/discover/${t}`, q).then((d) => d.results.map((x: any) => norm(x, t)))));
  return lists.flat().sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0)).slice(0, 10);
}
