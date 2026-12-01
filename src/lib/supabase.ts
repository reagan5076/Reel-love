import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { decode } from 'base64-arraybuffer';
import { AppState } from 'react-native';

import { isWeb, webJpeg, type Picked } from './platform';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const supabaseConfigured = url.startsWith('https://') && key.length > 20;

export const supabase = createClient(url || 'https://placeholder.supabase.co', key || 'placeholder', {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

AppState.addEventListener('change', (s) => {
  if (s === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

/** Upload a picked photo; returns its public URL. */
export async function uploadPhoto(userId: string, photo: Picked, folder = 'posts') {
  const path = `${userId}/${folder}-${Date.now()}.jpg`;
  const body = isWeb ? await webJpeg(photo.uri) : decode(photo.base64 ?? '');
  const { error } = await supabase.storage.from('photos').upload(path, body, { contentType: 'image/jpeg' });
  if (error) throw error;
  return supabase.storage.from('photos').getPublicUrl(path).data.publicUrl;
}

export const today = () => new Date().toLocaleDateString('en-CA');
