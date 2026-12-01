import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import type { RankRow } from './rank';
import { supabase } from './supabase';
import type { Title } from './tmdb';

export type Profile = { id: string; username: string; display_name: string; avatar_url: string | null; couple_id: string | null };
export type Couple = { id: string; name: string; invite_code: string };
export type ListItem = Title & { id: string; scope: 'mine' | 'ours'; user_id: string; couple_id: string | null; created_at: string };

type Ctx = {
  session: Session | null;
  me: Profile | null;
  partner: Profile | null;
  couple: Couple | null;
  loading: boolean;
  refresh: () => Promise<void>;
};
const SessionCtx = createContext<Ctx>({ session: null, me: null, partner: null, couple: null, loading: true, refresh: async () => {} });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<Profile | null>(null);
  const [partner, setPartner] = useState<Profile | null>(null);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (s: Session | null) => {
    if (!s) {
      setMe(null); setPartner(null); setCouple(null); setLoading(false);
      return;
    }
    const { data: p } = await supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle();
    setMe(p ?? null);
    if (p?.couple_id) {
      const [{ data: c }, { data: others }] = await Promise.all([
        supabase.from('couples').select('*').eq('id', p.couple_id).maybeSingle(),
        supabase.from('profiles').select('*').eq('couple_id', p.couple_id).neq('id', p.id).limit(1),
      ]);
      setCouple(c ?? null);
      setPartner(others?.[0] ?? null);
    } else {
      setCouple(null); setPartner(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); load(data.session); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); load(s); });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const refresh = useCallback(() => load(session), [load, session]);
  return <SessionCtx.Provider value={{ session, me, partner, couple, loading, refresh }}>{children}</SessionCtx.Provider>;
}

export const useSession = () => useContext(SessionCtx);

/** Everything the couple screens need: both people's lists and rankings. */
export async function loadCouple(meId: string, partnerId: string | null, coupleId: string | null) {
  const ids = [meId, ...(partnerId ? [partnerId] : [])];
  const [lists, ranks] = await Promise.all([
    supabase.from('list_items').select('*').or(
      [`user_id.in.(${ids.join(',')})`, coupleId ? `couple_id.eq.${coupleId}` : ''].filter(Boolean).join(','),
    ).order('created_at', { ascending: false }),
    supabase.from('rankings').select('*').in('user_id', ids),
  ]);
  const L = (lists.data ?? []) as ListItem[];
  const R = (ranks.data ?? []) as RankRow[];
  return {
    mine: L.filter((x) => x.scope === 'mine' && x.user_id === meId),
    theirs: L.filter((x) => x.scope === 'mine' && x.user_id === partnerId),
    ours: L.filter((x) => x.scope === 'ours' && x.couple_id === coupleId),
    myRanks: R.filter((r) => r.user_id === meId),
    theirRanks: R.filter((r) => r.user_id === partnerId),
  };
}
export type CoupleData = Awaited<ReturnType<typeof loadCouple>>;

/** Add a title to my list or our list, and post it to the feed. */
export async function addToList(me: Profile, t: Title, scope: 'mine' | 'ours') {
  const row = { user_id: me.id, couple_id: me.couple_id, scope, tmdb_id: t.tmdb_id, media_type: t.media_type, title: t.title, poster_path: t.poster_path, year: t.year };
  const { error } = await supabase.from('list_items').insert(row);
  if (error && error.code !== '23505') throw error; // 23505 = already on the list
  if (!error) {
    await supabase.from('posts').insert({
      user_id: me.id, couple_id: me.couple_id, kind: 'want', tmdb_id: t.tmdb_id, media_type: t.media_type,
      title: t.title, poster_path: t.poster_path, year: t.year, caption: scope === 'ours' ? 'Added to our list' : null,
    });
  }
  return !error;
}
