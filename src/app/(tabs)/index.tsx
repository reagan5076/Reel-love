import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { Btn, Empty, H1, H2, Loading, P, Poster, s } from '@/components/ui';
import { keyOf, seeded } from '@/lib/rank';
import { loadCouple, useSession } from '@/lib/session';
import { supabase, today } from '@/lib/supabase';
import { useT } from '@/lib/theme';
import { img, type Title } from '@/lib/tmdb';

type Vote = { cands: Title[]; picks: (string | null)[] };

function pairsFor(c: Title[], day: string) {
  const all: [Title, Title][] = [];
  for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) all.push([c[i], c[j]]);
  return seeded(all, day).slice(0, 5);
}

export default function PickEm() {
  const t = useT();
  const { me, partner, couple } = useSession();
  const [pool, setPool] = useState<Title[] | null>(null);
  const [mine, setMine] = useState<Vote | null>(null);
  const [theirs, setTheirs] = useState<Vote | null>(null);
  const [streak, setStreak] = useState(0);
  const [round, setRound] = useState<{ cands: Title[]; i: number; picks: (string | null)[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const day = today();

  const load = useCallback(async () => {
    if (!me || !couple) return;
    const d = await loadCouple(me.id, partner?.id ?? null, couple.id);
    const ranked = new Set([...d.myRanks, ...d.theirRanks].map(keyOf));
    const uniq = (xs: Title[]) => [...new Map(xs.map((x) => [keyOf(x), x])).values()].filter((x) => !ranked.has(keyOf(x)));
    let p = uniq(d.ours);
    if (p.length < 4) p = uniq([...d.ours, ...d.mine, ...d.theirs]);
    setPool(p);
    const since = new Date(Date.now() - 60 * 864e5).toLocaleDateString('en-CA');
    const { data } = await supabase.from('picks').select('*').eq('couple_id', couple.id).gte('day', since);
    const rows = data ?? [];
    setMine((rows.find((r) => r.day === day && r.user_id === me.id)?.votes as Vote) ?? null);
    setTheirs((rows.find((r) => r.day === day && r.user_id !== me.id)?.votes as Vote) ?? null);
    const both = new Set(rows.filter((r) => rows.some((o) => o.day === r.day && o.user_id !== r.user_id)).map((r) => r.day));
    let n = 0;
    const dt = new Date();
    if (!both.has(dt.toLocaleDateString('en-CA'))) dt.setDate(dt.getDate() - 1);
    while (both.has(dt.toLocaleDateString('en-CA'))) { n++; dt.setDate(dt.getDate() - 1); }
    setStreak(n);
  }, [me, partner, couple, day]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!pool) return <Loading />;
  const cands = theirs?.cands ?? seeded(pool, day + couple!.id).slice(0, 5);

  async function vote(key: string | null) {
    if (!round) return;
    const picks = [...round.picks, key];
    const pr = pairsFor(round.cands, day);
    if (picks.length < pr.length) return setRound({ ...round, i: round.i + 1, picks });
    setBusy(true);
    const v: Vote = { cands: round.cands, picks };
    await supabase.from('picks').upsert({ couple_id: couple!.id, day, user_id: me!.id, votes: v });
    if (theirs) {
      const w = tally(v, theirs)[0]?.[0];
      if (w) await supabase.from('posts').insert({ user_id: me!.id, couple_id: couple!.id, kind: 'pick', tmdb_id: w.tmdb_id, media_type: w.media_type, title: w.title, poster_path: w.poster_path, year: w.year });
    }
    setRound(null); setBusy(false); load();
  }

  const header = (
    <>
      <Text style={{ color: t.red, fontWeight: '700', fontSize: 14 }}>
        {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}{streak > 0 ? ` · 🔥 ${streak}-day streak` : ''}
      </Text>
    </>
  );

  // Voting
  if (round) {
    const pr = pairsFor(round.cands, day);
    const [a, b] = pr[round.i];
    return (
      <ScrollView contentContainerStyle={s.pad}>
        {header}
        <H1 style={{ marginTop: 4 }}>Which one tonight?</H1>
        <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', marginVertical: 14 }}>
          {pr.map((_, i) => <View key={i} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i <= round.i ? t.red : t.line }} />)}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <PickCard t={a} onPress={() => vote(keyOf(a))} />
          <Text style={{ color: t.red, fontWeight: '900', fontSize: 18 }}>VS</Text>
          <PickCard t={b} onPress={() => vote(keyOf(b))} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <Btn title="Either's fine" kind="ghost" style={{ flex: 1 }} onPress={() => vote(null)} loading={busy} />
          <Btn title="Not tonight" kind="ghost" style={{ flex: 1 }} onPress={() => setRound(null)} />
        </View>
      </ScrollView>
    );
  }

  // Results
  if (mine) {
    const tl = tally(mine, theirs);
    const max = Math.max(1, ...tl.map((x) => x[1]));
    const w = tl[0]?.[0];
    return (
      <ScrollView contentContainerStyle={s.pad} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
        {header}
        {theirs && w ? (
          <View style={{ backgroundColor: t.red, borderRadius: 22, padding: 16, flexDirection: 'row', gap: 14, marginTop: 10 }}>
            <Poster path={w.poster_path} title={w.title} width={110} />
            <View style={{ flex: 1, justifyContent: 'center', gap: 6 }}>
              <Text style={{ color: '#fff', fontWeight: '700' }}>Tonight's pick</Text>
              <Text style={{ color: '#fff', fontWeight: '900', fontSize: 24, lineHeight: 26 }}>{w.title}</Text>
              <Text style={{ color: '#ffffffcc' }}>{[w.media_type === 'tv' ? 'Series' : 'Film', w.year].join(' · ')}</Text>
              <Btn title="We watched it — rank it" small kind="ghost" style={{ alignSelf: 'flex-start', marginTop: 4 }} onPress={() => router.push(`/rank/${w.media_type}/${w.tmdb_id}` as any)} />
            </View>
          </View>
        ) : (
          <>
            <H1 style={{ marginTop: 4 }}>Locked in. Waiting on {partner?.display_name ?? 'your partner'}.</H1>
            <P mute style={{ marginTop: 6 }}>{partner ? 'The winner shows up as soon as they play.' : "Your partner hasn't joined yet — share your code from the Us tab."}</P>
          </>
        )}
        <H2>The standings</H2>
        {tl.map(([x, n]) => (
          <Pressable key={keyOf(x)} onPress={() => router.push(`/title/${x.media_type}/${x.tmdb_id}` as any)} style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: t.ink, fontWeight: '700', flex: 1 }} numberOfLines={1}>{x.title}</Text>
              <Text style={{ color: t.mute, fontSize: 13 }}>{n} vote{n === 1 ? '' : 's'}</Text>
            </View>
            <View style={{ height: 10, borderRadius: 5, backgroundColor: t.line, marginTop: 5, overflow: 'hidden' }}>
              <View style={{ width: `${(n / max) * 100}%`, height: '100%', backgroundColor: t.red, borderRadius: 5 }} />
            </View>
          </Pressable>
        ))}
      </ScrollView>
    );
  }

  // Start
  return (
    <ScrollView contentContainerStyle={s.pad} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
      {header}
      <H1 style={{ marginTop: 4 }}>What are we watching tonight?</H1>
      <P mute style={{ marginTop: 8 }}>Five quick head-to-heads each. Your picks plus {partner ? `${partner.display_name}'s` : "your partner's"} add up to tonight's winner.</P>
      {cands.length < 2 ? (
        <Empty text="Add at least two titles to your lists and Reel Deal will start matching them up." action="Add titles" onAction={() => router.push('/search')} />
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 18 }}>
            <PickCard t={cands[0]} />
            <Text style={{ color: t.red, fontWeight: '900', fontSize: 18 }}>VS</Text>
            <PickCard t={cands[1]} />
          </View>
          <Btn title={theirs ? `Play — ${partner?.display_name ?? 'they'} already picked` : "Start tonight's Reel Deal"} onPress={() => setRound({ cands, i: 0, picks: [] })} />
          <P mute small style={{ textAlign: 'center', marginTop: 8 }}>{cands.length} contenders from your lists</P>
        </>
      )}
    </ScrollView>
  );
}

function tally(a: Vote, b: Vote | null) {
  const m = new Map<string, [Title, number]>(a.cands.map((c) => [keyOf(c), [c, 0]]));
  for (const k of [...a.picks, ...(b?.picks ?? [])]) if (k && m.has(k)) m.get(k)![1]++;
  return [...m.values()].sort((x, y) => y[1] - x[1]);
}

function PickCard({ t: x, onPress }: { t: Title; onPress?: () => void }) {
  const t = useT();
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => ({ flex: 1, backgroundColor: t.card, borderRadius: 18, padding: 8, gap: 6, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <View style={{ width: '100%', aspectRatio: 2 / 3, borderRadius: 12, overflow: 'hidden' }}>
        <PosterFill path={x.poster_path} title={x.title} />
      </View>
      <Text style={{ color: t.ink, fontWeight: '700', fontSize: 15 }} numberOfLines={2}>{x.title}</Text>
      <Text style={{ color: t.mute, fontSize: 12 }}>{[x.media_type === 'tv' ? 'Series' : 'Film', x.year].filter(Boolean).join(' · ')}</Text>
    </Pressable>
  );
}

function PosterFill({ path, title }: { path: string | null; title: string }) {
  const t = useT();
  const uri = img(path, 'w500');
  return uri ? <Image source={{ uri }} style={{ flex: 1 }} contentFit="cover" transition={150} /> : (
    <View style={{ flex: 1, backgroundColor: t.line, alignItems: 'center', justifyContent: 'center', padding: 8 }}><Text style={{ color: t.mute, fontWeight: '800', textAlign: 'center' }}>{title}</Text></View>
  );
}
