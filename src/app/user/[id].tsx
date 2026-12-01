import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { PostCard, POST_SELECT, TitleRow, type PostRow } from '@/components/cards';
import { Avatar, Btn, H2, Loading, P, Score, Seg } from '@/components/ui';
import { scored, tasteMatch, type RankRow } from '@/lib/rank';
import { useSession, type Profile } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/theme';

export default function UserScreen() {
  const t = useT();
  const nav = useNavigation();
  const { me } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [p, setP] = useState<Profile | null>(null);
  const [ranks, setRanks] = useState<RankRow[]>([]);
  const [mineR, setMineR] = useState<RankRow[]>([]);
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [follows, setFollows] = useState(false);
  const [tab, setTab] = useState<'posts' | 'ranked'>('posts');

  const load = useCallback(async () => {
    const [pp, r, mr, po, f] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', id).maybeSingle(),
      supabase.from('rankings').select('*').eq('user_id', id),
      supabase.from('rankings').select('*').eq('user_id', me!.id),
      supabase.from('posts').select(POST_SELECT).eq('user_id', id).order('created_at', { ascending: false }).limit(30),
      supabase.from('follows').select('followee').eq('follower', me!.id).eq('followee', id).maybeSingle(),
    ]);
    setP(pp.data as Profile); setRanks((r.data ?? []) as RankRow[]); setMineR((mr.data ?? []) as RankRow[]);
    setPosts((po.data ?? []) as unknown as PostRow[]); setFollows(!!f.data);
    nav.setOptions({ title: pp.data ? `@${pp.data.username}` : '' });
  }, [id, me, nav]);
  useEffect(() => { load(); }, [load]);

  if (!p || !me) return <Loading />;
  const m = tasteMatch(mineR, ranks);
  async function toggle() {
    if (follows) await supabase.from('follows').delete().eq('follower', me!.id).eq('followee', id);
    else await supabase.from('follows').insert({ follower: me!.id, followee: id });
    setFollows(!follows);
  }

  return (
    <ScrollView>
      <View style={{ padding: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar url={p.avatar_url} name={p.display_name} size={72} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.ink, fontSize: 22, fontWeight: '900' }}>{p.display_name}</Text>
            <P mute small>{ranks.length} ranked{m.pct != null ? ` · ${m.pct}% taste match with you` : ''}</P>
          </View>
        </View>
        {p.id !== me.id ? <Btn title={follows ? 'Following' : 'Follow'} kind={follows ? 'ghost' : 'primary'} onPress={toggle} /> : null}
        <Seg options={[{ key: 'posts', label: 'Posts' }, { key: 'ranked', label: 'Ranked' }]} value={tab} onChange={setTab} />
      </View>
      {tab === 'posts'
        ? posts.length ? posts.map((x) => <PostCard key={x.id} post={x} />) : <P mute style={{ textAlign: 'center' }}>No posts yet.</P>
        : <View style={{ paddingHorizontal: 16 }}>{scored(ranks).map((r, i) => <TitleRow key={r.id} item={r} n={i + 1} right={<Score value={r.score} />} />)}{!ranks.length ? <H2>Nothing ranked yet</H2> : null}</View>}
    </ScrollView>
  );
}
