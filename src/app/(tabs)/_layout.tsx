import { router } from 'expo-router';
import Tabs from 'expo-router/js-tabs';
import { Pressable } from 'react-native';

import { Ionicons, type IconName } from '@/components/ui';
import { useT } from '@/lib/theme';

const icon = (name: IconName) => ({ color, size }: { color: any; size: number }) => <Ionicons name={name} color={color} size={size} />;

export default function TabsLayout() {
  const t = useT();
  const add = () => (
    <Pressable onPress={() => router.push('/search')} hitSlop={10} style={{ marginRight: 16 }} accessibilityLabel="Add a title">
      <Ionicons name="add-circle" size={30} color={t.red} />
    </Pressable>
  );
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: t.red, tabBarInactiveTintColor: t.mute,
        tabBarStyle: { backgroundColor: t.bg, borderTopColor: t.line },
        headerStyle: { backgroundColor: t.bg }, headerShadowVisible: false, headerTintColor: t.ink,
        headerTitleStyle: { fontWeight: '900', fontSize: 20 }, headerTitleAlign: 'left', headerRight: add,
      }}>
      <Tabs.Screen name="index" options={{ title: 'Reel Deal', tabBarIcon: icon('flash') }} />
      <Tabs.Screen name="lists" options={{ title: 'Lists', tabBarIcon: icon('list') }} />
      <Tabs.Screen name="top" options={{ title: 'Top 10', tabBarIcon: icon('trophy') }} />
      <Tabs.Screen name="feed" options={{ title: 'Feed', tabBarIcon: icon('people') }} />
      <Tabs.Screen name="us" options={{ title: 'Us', tabBarIcon: icon('heart') }} />
    </Tabs>
  );
}
