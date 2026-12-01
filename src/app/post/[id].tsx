import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { PostCard, POST_SELECT, type PostRow } from '@/components/cards';
import { Avatar, Btn, Loading, P } from '@/components/ui';
import { ago } from '@/lib/rank';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/theme';

type Cm = { id: string; body: string; created_at: string; user_id: string; author: { id: string; display_name: string; avatar_url: string | null } | null };

export default function PostScreen() {
  const t = useT();
  const { me } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [post, setPost] = useState<PostRow | null>(null);
  const [cms, setCms] = useState<Cm[]>([]);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [p, c] = await Promise.all([
      supabase.from('posts').select(POST_SELECT).eq('id', id).maybeSingle(),
      supabase.from('comments').select('*, author:profiles!comments_user_id_fkey(id,display_name,avatar_url)').eq('post_id', id).order('created_at'),
    ]);
    setPost(p.data as unknown as PostRow);
    setCms((c.data ?? []) as unknown as Cm[]);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  async function send() {
    if (!body.trim()) return;
    setBusy(true);
    await supabase.from('comments').insert({ post_id: id, user_id: me!.id, body: body.trim() });
    setBody(''); setBusy(false); load();
  }

  if (!post) return <Loading />;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <PostCard post={post} onOpen={() => {}} />
        <View style={{ padding: 16, gap: 14 }}>
          {cms.length ? cms.map((c) => (
            <View key={c.id} style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={() => c.author && router.push(`/user/${c.author.id}` as any)}><Avatar url={c.author?.avatar_url} name={c.author?.display_name} size={32} /></Pressable>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.ink, fontSize: 15 }}><Text style={{ fontWeight: '800' }}>{c.author?.display_name}</Text> {c.body}</Text>
                <P mute small>{ago(c.created_at)}</P>
              </View>
            </View>
          )) : <P mute>No comments yet.</P>}
        </View>
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 1, borderColor: t.line, backgroundColor: t.bg }}>
        <TextInput value={body} onChangeText={setBody} placeholder="Add a comment…" placeholderTextColor={t.mute} maxLength={300}
          style={{ flex: 1, fontSize: 16, color: t.ink, backgroundColor: t.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10 }} />
        <Btn title="Post" small onPress={send} loading={busy} disabled={!body.trim()} />
      </View>
    </KeyboardAvoidingView>
  );
}
