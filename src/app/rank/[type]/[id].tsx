import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { Btn, Chip, Field, H1, H2, Ionicons, Loading, P, Poster, Score, s } from '@/components/ui';
import { BUCKETS, keyAt, ORDER, scoreMap, type Bucket, type RankRow } from '@/lib/rank';
import { useSession } from '@/lib/session';
import { supabase, uploadPhoto } from '@/lib/supabase';
import { say, type Picked } from '@/lib/platform';
import { useT } from '@/lib/theme';
import { details, img, OTHER_PLACES, type MediaType, type Provider, type Title } from '@/lib/tmdb';

export default function Rank() {
  const t = useT();
  const { me, partner } = useSession();
  const { type, id } = useLocalSearchParams<{ type: MediaType; id: string }>();
  const [title, setTitle] = useState<(Title & { providers: Provider[] }) | null>(null);
  const [mine, setMine] = useState<RankRow[]>([]);
  const [step, setStep] = useState<'react' | 'compare' | 'done'>('react');
  const [bucket, setBucket] = useState<Bucket | null>(null);
  const [on, setOn] = useState<string | null>(null);
  const [where, setWhere] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [bs, setBs] = useState({ lo: 0, hi: 0 });
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    details(type, Number(id)).then(setTitle).catch(() => say('Could not load this title'));
    supabase.from('rankings').select('*').eq('user_id', me!.id).then(({ data }) => {
      const rows = (data ?? []) as RankRow[];
      setMine(rows);
      const prev = rows.find((r) => r.tmdb_id === Number(id) && r.media_type === type);
      if (prev) { setBucket(prev.bucket); setOn(prev.watched_on); setWhere(prev.watched_where ?? ''); }
    });
  }, [type, id, me]);

  if (!title) return <Loading />;
  const others = (b: Bucket) => mine.filter((r) => r.bucket === b && !(r.tmdb_id === title.tmdb_id && r.media_type === title.media_type)).sort((a, z) => a.sort_key - z.sort_key);

  async function pickPhoto(camera: boolean) {
    const fn = camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
    if (camera) {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) return say('Camera access is off', 'Turn it on in Settings to snap a pic.');
    }
    const r = await fn({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 5], quality: 0.6, base64: true });
    if (!r.canceled) setPhoto({ uri: r.assets[0].uri, base64: r.assets[0].base64 ?? null });
  }

  function next() {
    if (!bucket) return;
    const n = others(bucket).length;
    if (n === 0) return save(0);
    setBs({ lo: 0, hi: n });
    setStep('compare');
  }

  function choose(v: 'new' | 'old' | 'tie' | 'skip') {
    const mid = Math.floor((bs.lo + bs.hi) / 2);
    let { lo, hi } = bs;
    if (v === 'new') hi = mid; else if (v === 'old') lo = mid + 1; else { lo = v === 'tie' ? mid : hi; hi = lo; }
    if (lo >= hi) save(lo); else setBs({ lo, hi });
  }

  async function save(index: number) {
    if (!bucket || !me || !title) return;
    setBusy(true);
    try {
      const sort_key = keyAt(others(bucket), index);
      const photo_url = photo ? await uploadPhoto(me.id, photo) : null;
      const row = { user_id: me.id, tmdb_id: title.tmdb_id, media_type: title.media_type, title: title.title, poster_path: title.poster_path, year: title.year, bucket, sort_key, watched_on: on, watched_where: where.trim() || null };
      const { error } = await supabase.from('rankings').upsert(row, { onConflict: 'user_id,tmdb_id,media_type' });
      if (error) throw error;
      const { data: fresh } = await supabase.from('rankings').select('*').eq('user_id', me.id);
      const score = scoreMap((fresh ?? []) as RankRow[]).get(`${title.media_type}:${title.tmdb_id}`) ?? null;
      await supabase.from('posts').insert({
        user_id: me.id, couple_id: me.couple_id, kind: 'rank', tmdb_id: title.tmdb_id, media_type: title.media_type, title: title.title,
        poster_path: title.poster_path, year: title.year, bucket, score, caption: note.trim() || null, watched_on: on, watched_where: where.trim() || null, photo_url,
      });
      // watched → off my want list; off ours once we've both ranked it
      await supabase.from('list_items').delete().eq('user_id', me.id).eq('scope', 'mine').eq('tmdb_id', title.tmdb_id).eq('media_type', title.media_type);
      if (partner) {
        const { data: theirs } = await supabase.from('rankings').select('id').eq('user_id', partner.id).eq('tmdb_id', title.tmdb_id).eq('media_type', title.media_type).maybeSingle();
        if (theirs) await supabase.from('list_items').delete().eq('couple_id', me.couple_id!).eq('scope', 'ours').eq('tmdb_id', title.tmdb_id).eq('media_type', title.media_type);
      }
      setFinalScore(score);
      setStep('done');
    } catch (e: any) {
      say("Couldn't save", e.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  if (step === 'done')
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: t.bg }}>
        <Poster path={title.poster_path} title={title.title} width={140} />
        <H1 style={{ textAlign: 'center' }}>{title.title}</H1>
        <Score value={finalScore} size={84} />
        <P mute style={{ textAlign: 'center' }}>Posted to your feed{partner ? ` — ${partner.display_name} can see it now` : ''}.</P>
        <Btn title="Done" onPress={() => router.back()} style={{ alignSelf: 'stretch' }} />
      </View>
    );

  if (step === 'compare') {
    const list = others(bucket!);
    const o = list[Math.floor((bs.lo + bs.hi) / 2)];
    const total = Math.max(1, Math.ceil(Math.log2(list.length + 1)));
    return (
      <ScrollView contentContainerStyle={s.pad}>
        <Text style={{ color: t.red, fontWeight: '700' }}>Which did you like more?</Text>
        <P mute small>Question {Math.min(total, Math.round(Math.log2(list.length + 1) - Math.log2(bs.hi - bs.lo + 1)) + 1)} of about {total}</P>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 16 }}>
          <Versus x={title} onPress={() => choose('new')} />
          <Text style={{ color: t.red, fontWeight: '900', fontSize: 18 }}>OR</Text>
          <Versus x={o} onPress={() => choose('old')} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn title="Too tough" kind="ghost" style={{ flex: 1 }} onPress={() => choose('tie')} loading={busy} />
          <Btn title="Skip" kind="ghost" style={{ flex: 1 }} onPress={() => choose('skip')} />
        </View>
      </ScrollView>
    );
  }

  const placeOpts = [...title.providers.map((p) => p.provider_name), ...OTHER_PLACES];
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-end' }}>
          <Poster path={title.poster_path} title={title.title} width={86} />
          <View style={{ flex: 1 }}>
            <H1 style={{ fontSize: 24, lineHeight: 27 }}>{title.title}</H1>
            <P mute small>{[title.media_type === 'tv' ? 'Series' : 'Film', title.year].join(' · ')}</P>
          </View>
        </View>

        <H2>How was it?</H2>
        <View style={{ gap: 10 }}>
          {ORDER.map((b) => (
            <Pressable key={b} onPress={() => setBucket(b)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 2, borderColor: bucket === b ? t.ink : t.line }}>
              <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: { love: t.teal, fine: t.sun, meh: t.grey }[b] }} />
              <Text style={{ color: t.ink, fontWeight: '800', fontSize: 17 }}>{BUCKETS[b].label}</Text>
            </Pressable>
          ))}
        </View>

        <H2>Where'd you watch?</H2>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {placeOpts.map((p) => <Chip key={p} label={p} on={on === p} onPress={() => setOn(on === p ? null : p)} />)}
        </View>
        <View style={{ height: 10 }} />
        <Field placeholder="Where? e.g. AMC Grapevine, your couch" value={where} onChangeText={setWhere} maxLength={60} />

        <H2>Snack or date-night pic</H2>
        {photo ? (
          <View>
            <Image source={{ uri: photo.uri }} style={{ width: '100%', aspectRatio: 4 / 5, borderRadius: 16 }} contentFit="cover" />
            <Pressable onPress={() => setPhoto(null)} style={{ position: 'absolute', top: 10, right: 10, backgroundColor: '#000a', borderRadius: 20, padding: 6 }} accessibilityLabel="Remove photo">
              <Ionicons name="close" size={20} color="#fff" />
            </Pressable>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn title="Take photo" icon="camera-outline" kind="ghost" style={{ flex: 1 }} onPress={() => pickPhoto(true)} />
            <Btn title="From library" icon="images-outline" kind="ghost" style={{ flex: 1 }} onPress={() => pickPhoto(false)} />
          </View>
        )}

        <H2>Leave a note</H2>
        <Field placeholder={partner ? `Something for ${partner.display_name} and your friends…` : 'What did you think?'} value={note} onChangeText={setNote} multiline maxLength={500} style={{ minHeight: 80, textAlignVertical: 'top' }} />

        <Btn title={bucket ? 'Next' : 'Pick how it was'} disabled={!bucket} loading={busy} onPress={next} style={{ marginTop: 20 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Versus({ x, onPress }: { x: { title: string; poster_path: string | null; year?: string | null }; onPress: () => void }) {
  const t = useT();
  const uri = img(x.poster_path, 'w500');
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flex: 1, backgroundColor: t.card, borderRadius: 18, padding: 8, gap: 6, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <View style={{ width: '100%', aspectRatio: 2 / 3, borderRadius: 12, overflow: 'hidden', backgroundColor: t.line }}>
        {uri ? <Image source={{ uri }} style={{ flex: 1 }} contentFit="cover" /> : null}
      </View>
      <Text style={{ color: t.ink, fontWeight: '700' }} numberOfLines={2}>{x.title}</Text>
      <Text style={{ color: t.mute, fontSize: 12 }}>{x.year}</Text>
    </Pressable>
  );
}
