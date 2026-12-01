import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Btn, Field, H1, P, Seg } from '@/components/ui';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { appLink, isWeb, say, shareText } from '@/lib/platform';
import { useT } from '@/lib/theme';

function Shell({ children }: { children: React.ReactNode }) {
  const t = useT();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 22, gap: 14, flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
          <Logo />
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Logo() {
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
      <View style={{ width: 34, height: 34 }}>
        <View style={{ position: 'absolute', left: 0, top: 6, width: 20, height: 26, borderRadius: 5, backgroundColor: t.me, transform: [{ rotate: '-8deg' }] }} />
        <View style={{ position: 'absolute', left: 12, top: 2, width: 20, height: 26, borderRadius: 5, backgroundColor: t.partner, transform: [{ rotate: '8deg' }] }} />
      </View>
      <Text style={{ color: t.ink, fontSize: 24, fontWeight: '900', letterSpacing: -0.5 }}>Reel Love</Text>
    </View>
  );
}

export function SetupMissing() {
  return (
    <Shell>
      <H1>Almost there</H1>
      <P mute>{isWeb ? "The app's keys aren't set yet. Add the three secrets in your GitHub repo (Settings → Secrets → Actions), then re-run the Build and publish workflow." : 'The app needs its keys. Copy .env.example to .env, paste your Supabase and TMDB keys, then restart with npx expo start.'}</P>
    </Shell>
  );
}

export function AuthScreen() {
  const [mode, setMode] = useState<'in' | 'up'>('up');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    const r = mode === 'up'
      ? await supabase.auth.signUp({ email: email.trim(), password: pw })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    setBusy(false);
    if (r.error) say('Hmm', r.error.message);
    else if (mode === 'up' && !r.data.session) say('Check your email', 'Confirm your address, then sign in. (Or turn off "Confirm email" in Supabase — README step 2.)');
  }
  return (
    <Shell>
      <H1>Stop scrolling. Start watching.</H1>
      <P mute>His list, her list, our list — and a daily Reel Deal that settles what you're watching tonight in under a minute.</P>
      <Seg options={[{ key: 'up', label: 'Create account' }, { key: 'in', label: 'Sign in' }]} value={mode} onChange={setMode} />
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
      <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry autoComplete={mode === 'up' ? 'new-password' : 'current-password'} textContentType={mode === 'up' ? 'newPassword' : 'password'} />
      <Btn title={mode === 'up' ? 'Create account' : 'Sign in'} onPress={go} loading={busy} disabled={!email.includes('@') || pw.length < 6} />
    </Shell>
  );
}

export function ProfileSetup() {
  const { session, refresh } = useSession();
  const [name, setName] = useState('');
  const [user, setUser] = useState('');
  const [busy, setBusy] = useState(false);
  const clean = user.toLowerCase().replace(/[^a-z0-9_]/g, '');
  async function go() {
    setBusy(true);
    const { error } = await supabase.from('profiles').insert({ id: session!.user.id, display_name: name.trim(), username: clean });
    setBusy(false);
    if (error) say('Hmm', error.code === '23505' ? 'That username is taken.' : error.message);
    else refresh();
  }
  return (
    <Shell>
      <H1>What should we call you?</H1>
      <Field label="First name" value={name} onChangeText={setName} maxLength={20} autoComplete="given-name" />
      <Field label="Username (how friends find you)" value={clean} onChangeText={setUser} autoCapitalize="none" maxLength={20} />
      <Btn title="Continue" onPress={go} loading={busy} disabled={!name.trim() || clean.length < 3} />
    </Shell>
  );
}

export function CoupleSetup() {
  const { refresh } = useSession();
  const t = useT();
  const [mode, setMode] = useState<'new' | 'join'>('new');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [made, setMade] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function create() {
    setBusy(true);
    const { data, error } = await supabase.rpc('create_couple', { couple_name: name.trim() });
    setBusy(false);
    if (error) say('Hmm', error.message);
    else setMade(data as string);
  }
  async function join() {
    setBusy(true);
    const { error } = await supabase.rpc('join_couple', { code });
    setBusy(false);
    if (error) say('Hmm', error.message);
    else refresh();
  }
  if (made)
    return (
      <Shell>
        <H1>Send this to your person</H1>
        <View style={{ backgroundColor: t.card, borderRadius: 18, padding: 22, alignItems: 'center' }}>
          <Text style={{ color: t.red, fontSize: 40, fontWeight: '900', letterSpacing: 6 }}>{made}</Text>
        </View>
        <P mute>They open the link, add it to their home screen, make an account, tap "Join with a code" and type it in.</P>
        <Btn title="Share code" kind="ghost" icon="share-outline" onPress={() => shareText(`Join me on Reel Love — our code is ${made}. ${appLink()}`)} />
        <Btn title="Done" onPress={refresh} />
      </Shell>
    );
  return (
    <Shell>
      <H1>Link up with your partner</H1>
      <P mute>One of you starts the couple, the other joins with a code. You can do this now and they can join later.</P>
      <Seg options={[{ key: 'new', label: 'Start our couple' }, { key: 'join', label: 'Join with a code' }]} value={mode} onChange={setMode} />
      {mode === 'new' ? (
        <>
          <Field label="Couple name (optional)" placeholder="e.g. Movie Night HQ" value={name} onChangeText={setName} maxLength={30} />
          <Btn title="Create and get our code" onPress={create} loading={busy} />
        </>
      ) : (
        <>
          <Field label="6-character code" value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" maxLength={6} />
          <Btn title="Join" onPress={join} loading={busy} disabled={code.length !== 6} />
        </>
      )}
    </Shell>
  );
}
