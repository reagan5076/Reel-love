import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { TitleRow } from '@/components/cards';
import { Btn, Empty, Loading, P, Score, Seg, s } from '@/components/ui';
import { keyOf, scored, scoreMap } from '@/lib/rank';
import { addToList, loadCouple, useSession, type CoupleData } from '@/lib/session';

type Who = 'me' | 'ours' | 'them';

export default function Lists() {
  const { me, partner, couple } = useSession();
  const [d, setD] = useState<CoupleData | null>(null);
  const [who, setWho] = useState<Who>('ours');
  const [mode, setMode] = useState<'want' | 'ranked'>('want');

  const load = useCallback(async () => {
    if (me) setD(await loadCouple(me.id, partner?.id ?? null, couple?.id ?? null));
  }, [me, partner, couple]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (!d || !me) return <Loading />;

  const sa = scoreMap(d.myRanks), sb = scoreMap(d.theirRanks);
  const bothRanked = new Set([...sa.keys()].filter((k) => sb.has(k)));
  const mineKeys = new Set(d.mine.map(keyOf));
  const theirKeys = new Set(d.theirs.map(keyOf));
  const myRanked = new Set(sa.keys());

  // Ours = added together + everything on both personal lists, minus what you've both ranked
  const ours = [...new Map([...d.ours, ...d.mine.filter((x) => theirKeys.has(keyOf(x)))].map((x) => [keyOf(x), x])).values()].filter((x) => !bothRanked.has(keyOf(x)));
  const name = (w: Who) => (w === 'me' ? me.display_name : w === 'them' ? partner?.display_name ?? 'Partner' : 'Ours');

  let body;
  if (mode === 'want') {
    const items = who === 'me' ? d.mine.filter((x) => !myRanked.has(keyOf(x))) : who === 'them' ? d.theirs.filter((x) => !sb.has(keyOf(x))) : ours;
    body = items.length ? items.map((x) => (
      <TitleRow key={x.id} item={x}
        sub={[x.media_type === 'tv' ? 'Series' : 'Film', x.year, who === 'ours' && mineKeys.has(keyOf(x)) && theirKeys.has(keyOf(x)) ? "It's a match ♥" : null].filter(Boolean).join(' · ')}
        right={who === 'them'
          ? mineKeys.has(keyOf(x)) ? <P mute small>On mine ✓</P> : <Btn small kind="ghost" title="+ Mine" onPress={async () => { await addToList(me, x, 'mine'); load(); }} />
          : <Btn small kind="ghost" title="Seen it" onPress={() => router.push(`/rank/${x.media_type}/${x.tmdb_id}` as any)} />}
      />
    )) : <Empty text={who === 'them' ? `${name('them')} hasn't added anything yet.` : 'Nothing here yet.'} action="Add a title" onAction={() => router.push('/search')} />;
  } else if (who === 'ours') {
    const rows = scored(d.myRanks).filter((r) => bothRanked.has(keyOf(r)))
      .map((r) => ({ r, a: sa.get(keyOf(r))!, b: sb.get(keyOf(r))! }))
      .sort((x, y) => y.a + y.b - (x.a + x.b));
    body = rows.length ? (
      <>
        <P mute small style={{ marginBottom: 4 }}>Titles you've both ranked, by combined score. Small circles: {me.display_name}, then {name('them')}.</P>
        {rows.map(({ r, a, b }, i) => (
          <TitleRow key={r.id} item={r} n={i + 1} right={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Score value={a} size={30} /><Score value={b} size={30} /><Score value={Math.round((a + b) * 5) / 10} />
            </View>} />
        ))}
      </>
    ) : <Empty text="When you've both ranked the same title, it lands here with your combined score." />;
  } else {
    const rows = scored(who === 'me' ? d.myRanks : d.theirRanks);
    body = rows.length ? rows.map((r, i) => (
      <TitleRow key={r.id} item={r} n={i + 1} sub={[r.media_type === 'tv' ? 'Series' : 'Film', r.year, r.watched_on].filter(Boolean).join(' · ')} right={<Score value={r.score} />} />
    )) : <Empty text="Nothing ranked yet. Watch something, then tap Seen it." />;
  }

  return (
    <ScrollView contentContainerStyle={s.pad} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
      <Seg<Who> options={[{ key: 'me', label: name('me') }, { key: 'ours', label: 'Ours' }, { key: 'them', label: name('them') }]} value={who} onChange={setWho} />
      <Seg options={[{ key: 'want', label: 'Want to watch' }, { key: 'ranked', label: 'Ranked' }]} value={mode} onChange={setMode} style={{ marginTop: 8, marginBottom: 6 }} />
      {body}
    </ScrollView>
  );
}
