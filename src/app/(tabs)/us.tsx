import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Avatar, Btn, Field, H2, Loading, P, Score, s } from '@/components/ui';
import { scored, tasteMatch } from '@/lib/rank';
import { loadCouple, useSession, type CoupleData, type Profile } from '@/lib/session';
import { supabase, uploadPhoto } from '@/lib/supabase';
import { isWeb, say, shareText } from '@/lib/platform';
import { setupCode } from '@/lib/config';
import { inviteText } from '@/screens/onboarding';
import { useT } from '@/lib/theme';

export default function Us() {
  const t = useT();
  const { me, partner, couple, refresh } = useSession();
  const [d, setD] = useState<CoupleData | null>(null);
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Profile[]>([]);
  const [following, setFollowing] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    if (!me) return;
    const [cd, a, b] = await Promise.all([
      loadCouple(me.id, partner?.id ?? null, couple?.id ?? null),
      supabase.from('follows').select('followee').eq('follower', me.id),
      supabase.from('follows').select('follower', { count: 'exact', head: true }).eq('followee', me.id),
    ]);
    setD(cd);
    setFollowing(new Set((a.data ?? []).map((x) => x.followee)));
    setCounts({ following: a.data?.length ?? 0, followers: b.count ?? 0 });
  }, [me, partner, couple]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!d || !me || !couple) return <Loading />;
  const m = tasteMatch(d.myRanks, d.theirRanks);
  const split = m.split ? d.myRanks.find((r) => `${r.media_type}:${r.tmdb_id}` === m.split) : null;

  async function findPeople(text: string) {
    setQ(text);
    const v = text.trim().toLowerCase();
    if (v.length < 2) return setHits([]);
    const { data } = await supabase.from('profiles').select('*').or(`username.ilike.%${v.replace(/[%,()]/g, '')}%,display_name.ilike.%${v.replace(/[%,()]/g, '')}%`).neq('id', me!.id).limit(10);
    setHits((data ?? []) as Profile[]);
  }
  async function follow(id: string) {
    if (following.has(id)) await supabase.from('follows').delete().eq('follower', me!.id).eq('followee', id);
    else await supabase.from('follows').insert({ follower: me!.id, followee: id });
    load();
  }
  async function changeAvatar() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6, base64: true });
    if (r.canceled) return;
    try {
      const url = await uploadPhoto(me!.id, { uri: r.assets[0].uri, base64: r.assets[0].base64 ?? null }, 'avatar');
      await supabase.from('profiles').update({ avatar_url: url }).eq('id', me!.id);
      refresh();
    } catch (e: any) { say('Upload failed', e.message); }
  }

  return (
    <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      {/* couple card */}
      <View style={{ backgroundColor: t.card, borderRadius: 22, padding: 16, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Pressable onPress={changeAvatar}><Avatar url={me.avatar_url} name={me.display_name} size={56} color={t.me} /></Pressable>
          <View style={{ marginLeft: -12, borderRadius: 32, borderWidth: 3, borderColor: t.card }}>
            {partner ? <Avatar url={partner.avatar_url} name={partner.display_name} size={56} color={t.partner} /> : <Avatar name="+" size={56} color={t.line} />}
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ color: t.ink, fontWeight: '900', fontSize: 20 }} numberOfLines={1}>{couple.name}</Text>
            <P mute small>{me.display_name}{partner ? ` & ${partner.display_name}` : ' · waiting for your partner'}</P>
            <P mute small>{counts.followers} followers · {counts.following} following</P>
          </View>
        </View>
        {!partner ? (
          <Btn title={`Invite partner · code ${couple.invite_code}`} icon="share-outline" onPress={() => shareText(inviteText(couple.invite_code))} />
        ) : null}
        <P mute small>Tap your photo to change it.</P>
      </View>

      {/* taste match */}
      <H2>Taste match</H2>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: t.card, borderRadius: 20, padding: 16 }}>
        <View style={{ width: 86, height: 86, borderRadius: 43, borderWidth: 8, borderColor: m.pct == null ? t.line : t.red, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: t.ink, fontSize: 22, fontWeight: '900' }}>{m.pct == null ? '–' : `${m.pct}%`}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <P>{m.shared ? `Based on ${m.shared} title${m.shared === 1 ? '' : 's'} you've both ranked.` : 'Rank the same titles to see how your tastes line up.'}</P>
          {split ? <P mute small style={{ marginTop: 4 }}>Biggest split: {split.title}</P> : null}
        </View>
      </View>

      <H2>Top 3</H2>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[{ p: me, r: d.myRanks }, { p: partner, r: d.theirRanks }].map(({ p, r }, i) => (
          <View key={i} style={{ flex: 1, backgroundColor: t.card, borderRadius: 16, padding: 12, gap: 8 }}>
            <Text style={{ color: t.ink, fontWeight: '800' }}>{p?.display_name ?? 'Partner'}</Text>
            {scored(r).slice(0, 3).map((x) => (
              <Pressable key={x.id} onPress={() => router.push(`/title/${x.media_type}/${x.tmdb_id}` as any)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Score value={x.score} size={30} />
                <Text style={{ color: t.ink, fontSize: 13, flex: 1 }} numberOfLines={2}>{x.title}</Text>
              </Pressable>
            ))}
            {!r.length ? <P mute small>Nothing yet</P> : null}
          </View>
        ))}
      </View>

      <H2>Find friends</H2>
      <Field placeholder="Search by name or username" value={q} onChangeText={findPeople} autoCapitalize="none" />
      {hits.map((h) => (
        <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderColor: t.line }}>
          <Pressable onPress={() => router.push(`/user/${h.id}` as any)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <Avatar url={h.avatar_url} name={h.display_name} />
            <View><Text style={{ color: t.ink, fontWeight: '700' }}>{h.display_name}</Text><P mute small>@{h.username}</P></View>
          </Pressable>
          <Btn small kind={following.has(h.id) ? 'ghost' : 'primary'} title={following.has(h.id) ? 'Following' : 'Follow'} onPress={() => follow(h.id)} />
        </View>
      ))}
      <P mute small style={{ marginTop: 8 }}>Your username is @{me.username}.</P>

      {isWeb ? (
        <>
          <H2>Setup code</H2>
          <P mute small>Send this to your partner so their app connects to yours without typing keys.</P>
          <Btn title="Copy setup code" kind="ghost" icon="copy-outline" style={{ marginTop: 8 }} onPress={() => shareText(setupCode())} />
        </>
      ) : null}

      <Btn title="Sign out" kind="outline" style={{ marginTop: 30 }} onPress={() => supabase.auth.signOut()} />
    </ScrollView>
  );
}
