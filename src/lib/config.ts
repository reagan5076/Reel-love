// Keys come from build-time env (native / CI builds) or, in the installable web app, from the in-app setup screen.
export type Cfg = { url: string; key: string; tmdb: string };
const g = globalThis as any;

function stored(): Partial<Cfg> {
  try { return JSON.parse(g.localStorage?.getItem('rl-config') || '{}'); } catch { return {}; }
}
const s = stored();
export const cfg: Cfg = {
  url: process.env.EXPO_PUBLIC_SUPABASE_URL || s.url || '',
  key: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || s.key || '',
  tmdb: process.env.EXPO_PUBLIC_TMDB_TOKEN || s.tmdb || '',
};
export const fromSetupScreen = !process.env.EXPO_PUBLIC_SUPABASE_URL && !!s.url;

export function saveCfg(c: Cfg) {
  g.localStorage?.setItem('rl-config', JSON.stringify(c));
  g.location?.reload();
}

/** A code one partner shares so the other can skip typing keys. */
export const setupCode = () => 'RL1.' + g.btoa(JSON.stringify(cfg));
export function readSetupCode(code: string): Cfg | null {
  try {
    const c = JSON.parse(g.atob(code.trim().replace(/^RL1\./, '')));
    return c.url && c.key && c.tmdb ? { url: c.url, key: c.key, tmdb: c.tmdb } : null;
  } catch { return null; }
}

/** Checks the keys before saving. Returns an error message, or null if all good. */
export async function checkCfg(c: Cfg): Promise<string | null> {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(c.url.trim())) return 'The Supabase Project URL should look like https://abcd1234.supabase.co';
  try {
    const r = await fetch(`${c.url.replace(/\/$/, '')}/rest/v1/profiles?select=id&limit=1`, { headers: { apikey: c.key, Authorization: `Bearer ${c.key}` } });
    if (r.status === 401 || r.status === 403) return "Supabase didn't accept that key. Use the anon / publishable key.";
    if (r.status === 404) return "Supabase is connected, but the database isn't set up yet. Tap \"Copy database setup\", paste it into Supabase's SQL Editor and tap Run.";
    if (!r.ok) return `Supabase answered with an error (${r.status}).`;
  } catch { return "Couldn't reach Supabase. Check the Project URL."; }
  try {
    const r = await fetch('https://api.themoviedb.org/3/configuration', { headers: { Authorization: `Bearer ${c.tmdb}` } });
    if (!r.ok) return "TMDB didn't accept that token. Use the long API Read Access Token, not the short API Key.";
  } catch { return "Couldn't reach TMDB."; }
  return null;
}
