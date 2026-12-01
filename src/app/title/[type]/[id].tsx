import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { PostCard, POST_SELECT, type PostRow } from '@/components/cards';
import { Btn, H1, H2, Loading, P, Poster, Score } from '@/components/ui';
import { keyOf, scoreMap } from '@/lib/rank';
import { addToList, loadCouple, useSession, type CoupleData } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/theme';
import { details, img, type MediaType, type Provider, type Title } from '@/lib/tmdb';

export default function TitleScreen() {
  const t = useT();
  const { me, partner, couple } = useSession();
  const { type, id } = useLocalSearchParams<{ type: MediaType; id: string }>();
  const [x, setX] = useState<(Title & { providers: Provider[] }) | null>(null);
  const [d, setD] = useState<CoupleData | null>(null);
  const [posts, setPosts] = useState<PostRow[]>([]);

  const load = useCallback(async () => {
    const [tt, cd, p] = await Promise.all([
      details(type, Number(id)),
      loadCouple(me!.id, partner?.id ?? null, couple?.id ?? null),
      supabase.from('posts').select(POST_SELECT).eq('tmdb_id', Number(id)).eq('media_type', type).eq('kind', 'rank').order('created_at', { ascending: false }).limit(10),
    ]);
    setX(tt); setD(cd); setPosts((p.data ?? []) as unknown as PostRow[]);
  }, [type, id, me, partner, couple]);
  useFocusEffect(useCallback(() => { load().catch(() => {}); }, [load]));

  if (!x || !d || !me) return <Loading />;
  const k = keyOf(x);
  const myS = scoreMap(d.myRanks).get(k), theirS = scoreMap(d.theirRanks).get(k);
  const onMine = d.mine.some((y) => keyOf(y) === k), onOurs = d.ours.some((y) => keyOf(y) === k);
  const bg = img(x.backdrop_path, 'w780');

  async function toggle(scope: 'mine' | 'ours', on: boolean) {
    if (on) await supabase.from('list_items').delete().eq('scope', scope).eq('tmdb_id', x!.tmdb_id).eq('media_type', x!.media_type).eq(scope === 'mine' ? 'user_id' : 'couple_id', scope === 'mine' ? me!.id : me!.couple_id!);
    else await addToList(me!, x!, scope);
    load();
  }

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
      {bg ? <Image source={{ uri: bg }} style={{ width: '100%', aspectRatio: 16 / 9, backgroundColor: t.card }} contentFit="cover" /> : <View style={{ height: 60 }} />}
      <View style={{ flexDirection: 'row', gap: 14, paddingHorizontal: 16, marginTop: -50, alignItems: 'flex-end' }}>
        <Poster path={x.poster_path} title={x.title} width={110} style={{ borderWidth: 3, borderColor: t.bg }} />
        <View style={{ flex: 1, paddingBottom: 4 }}>
          <H1 style={{ fontSize: 24, lineHeight: 27 }}>{x.title}</H1>
          <P mute small>{[x.media_type === 'tv' ? 'Series' : 'Film', x.year, x.genres?.slice(0, 2).join(', '), x.runtime ? `${x.runtime}m` : null].filter(Boolean).join(' · ')}</P>
        </View>
      </View>

      <View style={{ paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          {[{ n: me.display_name, v: myS }, { n: partner?.display_name ?? 'Partner', v: theirS }].map((p) => (
            <View key={p.n} style={{ flex: 1, backgroundColor: t.card, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: t.ink, fontWeight: '800' }} numberOfLines={1}>{p.n}</Text>
              {p.v != null ? <Score value={p.v} size={38} /> : <P mute small>Not ranked</P>}
            </View>
          ))}
        </View>

        <View style={{ gap: 8, marginTop: 14 }}>
          <Btn title={myS != null ? 'Re-rank it' : "I've seen it — rank it"} icon="star" onPress={() => router.push(`/rank/${x.media_type}/${x.tmdb_id}` as any)} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn kind="ghost" style={{ flex: 1 }} icon={onMine ? 'checkmark' : 'add'} title={onMine ? 'On my list' : 'My list'} onPress={() => toggle('mine', onMine)} />
            <Btn kind="ghost" style={{ flex: 1 }} icon={onOurs ? 'checkmark' : 'heart-outline'} title={onOurs ? 'On our list' : 'Our list'} onPress={() => toggle('ours', onOurs)} />
          </View>
        </View>

        <H2>Where to watch</H2>
        {x.providers.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {x.providers.map((p) => (
              <View key={p.provider_id} style={{ alignItems: 'center', width: 70, gap: 4 }}>
                <Image source={{ uri: img(p.logo_path, 'w92') }} style={{ width: 52, height: 52, borderRadius: 12 }} />
                <Text style={{ color: t.mute, fontSize: 11, textAlign: 'center' }} numberOfLines={2}>{p.provider_name}</Text>
              </View>
            ))}
          </View>
        ) : <P mute>Not streaming on a subscription service in the US right now.</P>}
        <P mute small style={{ marginTop: 6 }}>Streaming data from JustWatch via TMDB.</P>

        {x.overview ? (<><H2>About</H2><P>{x.overview}</P></>) : null}
        {posts.length ? <H2>What people are saying</H2> : null}
      </View>
      {posts.map((p) => <PostCard key={p.id} post={p} />)}
    </ScrollView>
  );
}
