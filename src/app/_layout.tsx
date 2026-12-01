import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { router } from 'expo-router';
import Stack from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { Pressable, Text, useColorScheme } from 'react-native';

import { Loading } from '@/components/ui';
import { SessionProvider, useSession } from '@/lib/session';
import { supabaseConfigured } from '@/lib/supabase';
import { useT } from '@/lib/theme';
import { tmdbConfigured } from '@/lib/tmdb';
import { AuthScreen, CoupleSetup, ProfileSetup, SetupMissing } from '@/screens/onboarding';

export default function Root() {
  const scheme = useColorScheme();
  const t = useT();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: t.red, background: t.bg, card: t.bg, text: t.ink, border: t.line } }}>
      <StatusBar style="auto" />
      <SessionProvider>
        <Gate />
      </SessionProvider>
    </ThemeProvider>
  );
}

function Gate() {
  const { loading, session, me, couple } = useSession();
  const t = useT();
  if (!supabaseConfigured || !tmdbConfigured) return <SetupMissing />;
  if (loading) return <Loading />;
  if (!session) return <AuthScreen />;
  if (!me) return <ProfileSetup />;
  if (!couple) return <CoupleSetup />;
  const close = () => (
    <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={10} style={{ paddingHorizontal: 12 }}>
      <Text style={{ color: t.red, fontWeight: '700', fontSize: 16 }}>Close</Text>
    </Pressable>
  );
  return (
    <Stack screenOptions={{ headerTintColor: t.ink, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal', contentStyle: { backgroundColor: t.bg } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="search" options={{ title: 'Add a title', presentation: 'modal', headerLeft: close }} />
      <Stack.Screen name="rank/[type]/[id]" options={{ title: 'Rank it', presentation: 'modal', headerLeft: close }} />
      <Stack.Screen name="title/[type]/[id]" options={{ title: '' }} />
      <Stack.Screen name="post/[id]" options={{ title: 'Post' }} />
      <Stack.Screen name="user/[id]" options={{ title: '' }} />
    </Stack>
  );
}
