import { useState } from 'react';

import { checkCfg, readSetupCode, saveCfg, setupCode, type Cfg } from '@/lib/config';
import { SCHEMA_SQL } from '@/lib/schema';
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
  const t = useT();
  const g = globalThis as any;
  const standalone = !!g.navigator?.standalone || !!g.matchMedia?.('(display-mode: standalone)').matches;
  const iOS = /iPhone|iPad|iPod/.test(g.navigator?.userAgent ?? '');
  const [code, setCode] = useState('');
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [tmdb, setTmdb] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save(c: Cfg | null) {
    if (!c) return setErr("That setup code didn't work. Ask your partner to copy it again from the Us tab.");
    setBusy(true); setErr(null);
    const e = await checkCfg(c);
    setBusy(false);
    if (e) setErr(e); else saveCfg({ url: c.url.trim().replace(/\/$/, ''), key: c.key.trim(), tmdb: c.tmdb.trim() });
  }
  async function copySql() {
    try { await g.navigator.clipboard.writeText(SCHEMA_SQL); setCopied(true); } catch { say('Copy failed', 'Long-press to paste may need permission. Try again.'); }
  }
  const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Text style={{ color: t.red, fontWeight: '900', fontSize: 16, width: 18 }}>{n}</Text>
      <View style={{ flex: 1, gap: 8 }}>{children}</View>
    </View>
  );
  return (
    <Shell>
      <H1>Set up Reel Love</H1>
      {iOS && !standalone ? (
        <View style={{ backgroundColor: t.card, borderRadius: 16, padding: 14, gap: 4 }}>
          <Text style={{ color: t.ink, fontWeight: '800' }}>First: add it to your Home Screen</Text>
          <P mute small>Tap Share (the square with the arrow) → Add to Home Screen. Then open Reel Love from your Home Screen and finish setup there. Your phone keeps home-screen apps separate from Safari.</P>
        </View>
      ) : null}

      <View style={{ backgroundColor: t.card, borderRadius: 16, padding: 14, gap: 10 }}>
        <Text style={{ color: t.ink, fontWeight: '800' }}>Partner already set it up?</Text>
        <Field placeholder="Paste the setup code they sent you" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} />
        <Btn title="Use setup code" onPress={() => save(readSetupCode(code))} disabled={code.length < 20} loading={busy && code.length >= 20} />
      </View>

      <Text style={{ color: t.mute, fontWeight: '700', textAlign: 'center' }}>or set it up yourself (about 10 minutes)</Text>

      <Step n={1}>
        <P><Text style={{ fontWeight: '800' }}>Supabase</Text> (free): at supabase.com, create a project.</P>
        <Btn title={copied ? 'Copied ✓ Now paste it in Supabase' : 'Copy database setup'} kind="ghost" icon="copy-outline" onPress={copySql} />
        <P mute small>In Supabase: SQL Editor → New query → paste → Run. Then Authentication → Sign In / Providers → Email → turn off "Confirm email". Then Project Settings → API Keys.</P>
        <Field label="Project URL" placeholder="https://abcd1234.supabase.co" value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
        <Field label="anon / publishable key" placeholder="Never the secret or service_role key" value={key} onChangeText={setKey} autoCapitalize="none" autoCorrect={false} />
      </Step>
      <Step n={2}>
        <P><Text style={{ fontWeight: '800' }}>TMDB</Text> (free): at themoviedb.org → Settings → API, request a key, then copy the long "API Read Access Token".</P>
        <Field label="TMDB API Read Access Token" value={tmdb} onChangeText={setTmdb} autoCapitalize="none" autoCorrect={false} />
      </Step>
      {err ? <Text style={{ color: t.red, fontWeight: '600' }}>{err}</Text> : null}
      <Btn title="Check and save" onPress={() => save({ url, key, tmdb })} loading={busy && code.length < 20} disabled={!url || !key || !tmdb} />
      <P mute small>Your keys stay on this phone. After you link up as a couple, the Us tab gives you a setup code to send your partner.</P>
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
        <Btn title="Share code" kind="ghost" icon="share-outline" onPress={() => shareText(inviteText(made))} />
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

/** Invite text: app link, couple code, and (web) the setup code so they skip the keys. */
export function inviteText(coupleCode: string) {
  const web = isWeb ? `\n\nOpen it: ${appLink()}\nAdd it to your Home Screen, open it from there, and paste this setup code:\n${setupCode()}` : '';
  return `Join me on Reel Love! Our couple code is ${coupleCode}.${web}`;
}
