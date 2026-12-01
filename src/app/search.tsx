import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';

import { TitleRow } from '@/components/cards';
import { Btn, Field, P } from '@/components/ui';
import { addToList, useSession } from '@/lib/session';
import { say } from '@/lib/platform';
import { useT } from '@/lib/theme';
import { search, trending, type Title } from '@/lib/tmdb';

export default function Search() {
  const t = useT();
  const { me } = useSession();
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Title[] | null>(null);
  const [added, setAdded] = useState<Record<string, true>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      (q.trim() ? search(q.trim()) : trending()).then(setRes).catch(() => setRes([]));
    }, 300);
  }, [q]);

  async function add(x: Title, scope: 'mine' | 'ours') {
    try {
      await addToList(me!, x, scope);
      setAdded((a) => ({ ...a, [`${scope}${x.media_type}${x.tmdb_id}`]: true }));
    } catch (e: any) { say('Hmm', e.message); }
  }

  return (
    <FlatList
      data={res ?? []}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
      keyExtractor={(x) => `${x.media_type}${x.tmdb_id}`}
      ListHeaderComponent={
        <View style={{ paddingVertical: 12, gap: 8 }}>
          <Field placeholder="Search movies and shows" value={q} onChangeText={setQ} autoFocus returnKeyType="search" clearButtonMode="while-editing" />
          {!q ? <P mute small>Trending today</P> : null}
        </View>
      }
      ListEmptyComponent={res ? <P mute style={{ textAlign: 'center', marginTop: 20 }}>No matches.</P> : <ActivityIndicator color={t.red} style={{ marginTop: 30 }} />}
      renderItem={({ item: x }) => (
        <TitleRow item={x} right={
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Btn small kind={added[`mine${x.media_type}${x.tmdb_id}`] ? 'outline' : 'ghost'} title={added[`mine${x.media_type}${x.tmdb_id}`] ? '✓ Mine' : '+ Mine'} onPress={() => add(x, 'mine')} />
              <Btn small kind={added[`ours${x.media_type}${x.tmdb_id}`] ? 'outline' : 'ghost'} title={added[`ours${x.media_type}${x.tmdb_id}`] ? '✓ Ours' : '+ Ours'} onPress={() => add(x, 'ours')} />
            </View>
            <Btn small title="Seen it" onPress={() => router.push(`/rank/${x.media_type}/${x.tmdb_id}` as any)} />
          </View>
        } />
      )}
    />
  );
}
