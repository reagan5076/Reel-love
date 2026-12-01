import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ago } from '@/lib/rank';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/theme';
import { Avatar, Ionicons, P, Poster, Score } from './ui';

export const titleHref = (x: { media_type: string; tmdb_id: number }) => `/title/${x.media_type}/${x.tmdb_id}` as const;

export function TitleRow({ item, n, right, sub }: { item: { media_type: string; tmdb_id: number; title: string; poster_path: string | null; year?: string | null }; n?: number; right?: ReactNode; sub?: string }) {
  const t = useT();
  return (
    <Pressable onPress={() => router.push(titleHref(item) as any)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: t.line, opacity: pressed ? 0.7 : 1 })}>
      {n != null ? <Text style={{ width: 24, textAlign: 'right', fontWeight: '900', color: t.mute, fontSize: 15 }}>{n}</Text> : null}
      <Poster path={item.poster_path} title={item.title} width={46} radius={7} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16 }} numberOfLines={2}>{item.title}</Text>
        <Text style={{ color: t.mute, fontSize: 13 }} numberOfLines={1}>{sub ?? [item.media_type === 'tv' ? 'Series' : 'Film', item.year].filter(Boolean).join(' · ')}</Text>
      </View>
      {right}
    </Pressable>
  );
}

export type PostRow = {
  id: string; user_id: string; kind: 'rank' | 'want' | 'pick'; tmdb_id: number; media_type: string; title: string; poster_path: string | null;
  year: string | null; score: number | null; caption: string | null; watched_on: string | null; watched_where: string | null;
  photo_url: string | null; created_at: string;
  author: { id: string; display_name: string; username: string; avatar_url: string | null } | null;
  likes: { user_id: string }[]; comments: { count: number }[];
};
export const POST_SELECT = '*, author:profiles!posts_user_id_fkey(id,display_name,username,avatar_url), likes(user_id), comments(count)';

export function PostCard({ post, onOpen }: { post: PostRow; onOpen?: () => void }) {
  const t = useT();
  const { me } = useSession();
  const [likes, setLikes] = useState(post.likes.map((l) => l.user_id));
  const liked = !!me && likes.includes(me.id);
  const verb = post.kind === 'rank' ? 'ranked' : post.kind === 'pick' ? "won tonight's Reel Deal:" : post.caption === 'Added to our list' ? 'added to their couple list' : 'wants to watch';
  const caption = post.kind === 'want' && post.caption === 'Added to our list' ? null : post.caption;

  async function toggle() {
    if (!me) return;
    if (liked) {
      setLikes((l) => l.filter((x) => x !== me.id));
      await supabase.from('likes').delete().eq('post_id', post.id).eq('user_id', me.id);
    } else {
      setLikes((l) => [...l, me.id]);
      await supabase.from('likes').insert({ post_id: post.id, user_id: me.id });
    }
  }

  const goUser = () => post.author && router.push(`/user/${post.author.id}` as any);
  const goTitle = () => router.push(titleHref(post) as any);
  const ncm = post.comments?.[0]?.count ?? 0;

  return (
    <View style={{ backgroundColor: t.bg, borderBottomWidth: 8, borderColor: t.card }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12 }}>
        <Pressable onPress={goUser}><Avatar url={post.author?.avatar_url} name={post.author?.display_name} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.ink, fontSize: 15 }} numberOfLines={2}>
            <Text style={{ fontWeight: '800' }} onPress={goUser}>{post.author?.display_name ?? 'Someone'}</Text> {verb}{' '}
            <Text style={{ fontWeight: '800' }} onPress={goTitle}>{post.title}</Text>
          </Text>
          <Text style={{ color: t.mute, fontSize: 12 }}>@{post.author?.username} · {ago(post.created_at)}</Text>
        </View>
        {post.kind === 'rank' ? <Score value={post.score} /> : null}
      </View>

      {post.photo_url ? (
        <Pressable onPress={onOpen ?? goTitle}>
          <Image source={{ uri: post.photo_url }} style={{ width: '100%', aspectRatio: 4 / 5, backgroundColor: t.card }} contentFit="cover" transition={150} />
          <Pressable onPress={goTitle} style={{ position: 'absolute', left: 12, bottom: 12, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}>
            <Poster path={post.poster_path} title={post.title} width={72} radius={8} style={{ borderWidth: 2, borderColor: '#fff' }} />
          </Pressable>
        </Pressable>
      ) : (
        <Pressable onPress={goTitle} style={{ flexDirection: 'row', gap: 12, marginHorizontal: 14, padding: 10, borderRadius: 14, backgroundColor: t.card }}>
          <Poster path={post.poster_path} title={post.title} width={70} radius={8} />
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Text style={{ color: t.ink, fontWeight: '800', fontSize: 17 }} numberOfLines={2}>{post.title}</Text>
            <Text style={{ color: t.mute, fontSize: 13 }}>{[post.media_type === 'tv' ? 'Series' : 'Film', post.year].filter(Boolean).join(' · ')}</Text>
          </View>
        </Pressable>
      )}

      <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 12, gap: 6 }}>
        {post.watched_on || post.watched_where ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {post.watched_on ? <Meta icon="tv-outline" text={post.watched_on} /> : null}
            {post.watched_where ? <Meta icon="location-outline" text={post.watched_where} /> : null}
          </View>
        ) : null}
        {caption ? <P>{caption}</P> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 2 }}>
          <Pressable onPress={toggle} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }} accessibilityLabel={liked ? 'Unlike' : 'Like'}>
            <Ionicons name={liked ? 'heart' : 'heart-outline'} size={24} color={liked ? t.red : t.ink} />
            {likes.length ? <Text style={{ color: t.ink, fontWeight: '700' }}>{likes.length}</Text> : null}
          </Pressable>
          <Pressable onPress={onOpen ?? (() => router.push(`/post/${post.id}` as any))} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }} accessibilityLabel="Comments">
            <Ionicons name="chatbubble-outline" size={22} color={t.ink} />
            {ncm ? <Text style={{ color: t.ink, fontWeight: '700' }}>{ncm}</Text> : null}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function Meta({ icon, text }: { icon: 'tv-outline' | 'location-outline'; text: string }) {
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name={icon} size={15} color={t.mute} />
      <Text style={{ color: t.mute, fontSize: 13, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}
