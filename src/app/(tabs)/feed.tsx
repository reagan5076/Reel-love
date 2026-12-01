import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';

import { PostCard, POST_SELECT, type PostRow } from '@/components/cards';
import { Empty, Seg } from '@/components/ui';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/theme';

const PAGE = 20;

export default function Feed() {
  const t = useT();
  const { me, partner } = useSession();
  const [tab, setTab] = useState<'following' | 'everyone'>('following');
  const [posts, setPosts] = useState<PostRow[] | null>(null);
  const [more, setMore] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPage = useCallback(async (before?: string) => {
    let q = supabase.from('posts').select(POST_SELECT).order('created_at', { ascending: false }).limit(PAGE);
    if (before) q = q.lt('created_at', before);
    if (tab === 'following' && me) {
      const { data: f } = await supabase.from('follows').select('followee').eq('follower', me.id);
      const ids = [me.id, ...(partner ? [partner.id] : []), ...(f ?? []).map((x) => x.followee)];
      q = q.in('user_id', ids);
    }
    const { data } = await q;
    return (data ?? []) as unknown as PostRow[];
  }, [tab, me, partner]);

  const reload = useCallback(async () => {
    setRefreshing(true);
    const p = await fetchPage();
    setPosts(p); setMore(p.length === PAGE); setRefreshing(false);
  }, [fetchPage]);
  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  async function loadMore() {
    if (!more || !posts?.length) return;
    const p = await fetchPage(posts[posts.length - 1].created_at);
    setPosts([...posts, ...p]); setMore(p.length === PAGE);
  }

  return (
    <FlatList
      data={posts ?? []}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => <PostCard post={item} />}
      onRefresh={reload}
      refreshing={refreshing}
      onEndReached={loadMore}
      onEndReachedThreshold={0.5}
      ListHeaderComponent={
        <View style={{ padding: 12, borderBottomWidth: 8, borderColor: t.card }}>
          <Seg options={[{ key: 'following', label: 'Following' }, { key: 'everyone', label: 'Everyone' }]} value={tab} onChange={setTab} />
        </View>
      }
      ListEmptyComponent={posts ? (
        <Empty text={tab === 'following' ? 'Rank something or follow friends from the Us tab, and posts show up here.' : 'No posts yet. Be the first.'} action="Rank something" onAction={() => router.push('/search')} />
      ) : <ActivityIndicator color={t.red} style={{ marginTop: 40 }} />}
    />
  );
}
