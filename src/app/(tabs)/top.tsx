import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { Chip, P, Poster, Seg } from '@/components/ui';
import { useT } from '@/lib/theme';
import { SERVICES, topOn, trending, type Title } from '@/lib/tmdb';

export default function Top() {
  const t = useT();
  const [svc, setSvc] = useState<number | 'all'>(SERVICES[0].id);
  const [kind, setKind] = useState<'all' | 'movie' | 'tv'>('all');
  const [items, setItems] = useState<Title[] | null>(null);
  const [err, setErr] = useState(false);
  const [n, setN] = useState(0);

  useEffect(() => {
    let live = true;
    setItems(null); setErr(false);
    (svc === 'all' ? trending().then((x) => x.filter((y) => kind === 'all' || y.media_type === kind).slice(0, 10)) : topOn(svc, kind))
      .then((x) => live && setItems(x))
      .catch(() => live && setErr(true));
    return () => { live = false; };
  }, [svc, kind, n]);

  const cur = SERVICES.find((x) => x.id === svc);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={false} onRefresh={() => setN(n + 1)} />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 12 }}>
        <Chip label="Everywhere" on={svc === 'all'} onPress={() => setSvc('all')} />
        {SERVICES.map((x) => <Chip key={x.id} label={x.name} color={x.color} on={svc === x.id} onPress={() => setSvc(x.id)} />)}
      </ScrollView>
      <View style={{ paddingHorizontal: 16 }}>
        <Seg options={[{ key: 'all', label: 'Everything' }, { key: 'movie', label: 'Movies' }, { key: 'tv', label: 'Shows' }]} value={kind} onChange={setKind} />
        <Text style={{ color: t.ink, fontSize: 26, fontWeight: '900', marginTop: 18, letterSpacing: -0.5 }}>
          Top 10 {svc === 'all' ? 'trending today' : `on ${cur?.name}`}
        </Text>
        <P mute small style={{ marginBottom: 8 }}>{svc === 'all' ? 'Most-talked-about titles today, from TMDB.' : `Most popular right now among titles streaming on ${cur?.name} in the US, from TMDB.`}</P>
      </View>
      {err ? <P mute style={{ padding: 16 }}>Couldn't load this list. Pull down to try again.</P> : !items ? <ActivityIndicator color={t.red} style={{ marginTop: 40 }} /> : items.map((x, i) => (
        <Pressable key={`${x.media_type}${x.tmdb_id}`} onPress={() => router.push(`/title/${x.media_type}/${x.tmdb_id}` as any)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 16, paddingVertical: 8, opacity: pressed ? 0.7 : 1 })}>
          <Text style={{ width: 58, fontSize: 60, lineHeight: 64, fontWeight: '900', color: cur?.color ?? t.red, textAlign: 'center', marginRight: 6, letterSpacing: -3 }}>{i + 1}</Text>
          <Poster path={x.poster_path} title={x.title} width={92} radius={8} />
          <View style={{ flex: 1, marginLeft: 12, paddingBottom: 6 }}>
            <Text style={{ color: t.ink, fontWeight: '800', fontSize: 16 }} numberOfLines={2}>{x.title}</Text>
            <Text style={{ color: t.mute, fontSize: 13 }}>{[x.media_type === 'tv' ? 'Series' : 'Film', x.year].filter(Boolean).join(' · ')}</Text>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}
