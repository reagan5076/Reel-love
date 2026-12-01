import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { bucketOfScore } from '@/lib/rank';
import { useT } from '@/lib/theme';
import { img } from '@/lib/tmdb';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export { Ionicons };

export function Poster({ path, title, width = 92, radius = 10, style }: { path?: string | null; title?: string; width?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const t = useT();
  const h = width * 1.5;
  const uri = img(path, width > 200 ? 'w500' : width > 100 ? 'w342' : 'w185');
  return (
    <View style={[{ width, height: h, borderRadius: radius, overflow: 'hidden', backgroundColor: t.card }, style]}>
      {uri ? (
        <Image source={{ uri }} style={{ width, height: h }} contentFit="cover" transition={150} />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 6 }}>
          <Text style={{ color: t.mute, fontWeight: '800', textAlign: 'center', fontSize: Math.max(11, width / 8) }} numberOfLines={3}>{title}</Text>
        </View>
      )}
    </View>
  );
}

export function Score({ value, size = 44 }: { value: number | null | undefined; size?: number }) {
  const t = useT();
  if (value == null) return null;
  const c = { love: t.teal, fine: t.sun, meh: t.grey }[bucketOfScore(value)];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: size > 36 ? 2.5 : 2, borderColor: c, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
      <Text style={{ color: c, fontWeight: '900', fontSize: size * 0.34 }}>{value.toFixed(1)}</Text>
    </View>
  );
}

export function Btn({ title, onPress, kind = 'primary', small, disabled, loading, icon, style }: {
  title: string; onPress?: () => void; kind?: 'primary' | 'ghost' | 'outline'; small?: boolean; disabled?: boolean; loading?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>;
}) {
  const t = useT();
  const bg = kind === 'primary' ? t.red : kind === 'ghost' ? t.card : 'transparent';
  const fg = kind === 'primary' ? '#fff' : t.ink;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [{
        backgroundColor: bg, minHeight: small ? 36 : 50, paddingHorizontal: small ? 12 : 18, borderRadius: small ? 99 : 14,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
        borderWidth: kind === 'outline' ? 1.5 : 0, borderColor: t.line,
      }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={small ? 15 : 18} color={fg} /> : null}
      <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 13 : 16 }}>{title}</Text>
    </Pressable>
  );
}

export function Seg<K extends string>({ options, value, onChange, style }: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void; style?: StyleProp<ViewStyle> }) {
  const t = useT();
  return (
    <View style={[{ flexDirection: 'row', backgroundColor: t.card, borderRadius: 14, padding: 4, gap: 4 }, style]}>
      {options.map((o) => (
        <Pressable key={o.key} onPress={() => onChange(o.key)} style={{ flex: 1, minHeight: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: value === o.key ? t.bg : 'transparent' }}>
          <Text numberOfLines={1} style={{ fontWeight: '700', fontSize: 14, color: value === o.key ? t.ink : t.mute }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Chip({ label, on, onPress, color }: { label: string; on?: boolean; onPress?: () => void; color?: string }) {
  const t = useT();
  return (
    <Pressable onPress={onPress} style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: 99, borderWidth: 1.5, borderColor: on ? color ?? t.ink : t.line, backgroundColor: on ? color ?? t.ink : 'transparent', justifyContent: 'center' }}>
      <Text style={{ fontWeight: '700', fontSize: 13, color: on ? (color ? '#fff' : t.bg) : t.ink }}>{label}</Text>
    </Pressable>
  );
}

export function Avatar({ url, name, size = 36, color }: { url?: string | null; name?: string; size?: number; color?: string }) {
  const t = useT();
  if (url) return <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.card }} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color ?? t.red, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '900', fontSize: size * 0.42 }}>{(name ?? '?').slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

export function Field(p: TextInputProps & { label?: string }) {
  const t = useT();
  return (
    <View style={{ gap: 6 }}>
      {p.label ? <Text style={{ color: t.mute, fontWeight: '600', fontSize: 13 }}>{p.label}</Text> : null}
      <TextInput placeholderTextColor={t.mute} {...p} style={[{ fontSize: 16, color: t.ink, borderWidth: 1.5, borderColor: t.line, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11, backgroundColor: t.bg }, p.style]} />
    </View>
  );
}

export function H1({ children, style }: { children: ReactNode; style?: any }) {
  const t = useT();
  return <Text style={[{ color: t.ink, fontSize: 30, lineHeight: 33, fontWeight: '900', letterSpacing: -0.6 }, style]}>{children}</Text>;
}
export function H2({ children, style }: { children: ReactNode; style?: any }) {
  const t = useT();
  return <Text style={[{ color: t.ink, fontSize: 20, fontWeight: '800', marginTop: 22, marginBottom: 10 }, style]}>{children}</Text>;
}
export function P({ children, mute, small, style, numberOfLines }: { children: ReactNode; mute?: boolean; small?: boolean; style?: any; numberOfLines?: number }) {
  const t = useT();
  return <Text numberOfLines={numberOfLines} style={[{ color: mute ? t.mute : t.ink, fontSize: small ? 13 : 16, lineHeight: small ? 18 : 22 }, style]}>{children}</Text>;
}

export function Empty({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: 'center', padding: 28, gap: 14 }}>
      <P mute style={{ textAlign: 'center' }}>{text}</P>
      {action ? <Btn title={action} onPress={onAction} /> : null}
    </View>
  );
}

export function Loading() {
  const t = useT();
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}><ActivityIndicator color={t.red} size="large" /></View>;
}

export const s = StyleSheet.create({
  pad: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
