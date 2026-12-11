import { Ionicons } from '@expo/vector-icons';
import type { ColorValue } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';

import { colors } from '@/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function icon(name: IconName) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} size={size} color={color as string} />;
  };
}

// De knoppenbalk onderin: Tijdlijn, Clan, Kaart, Prestaties, Profiel.
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Tijdlijn', tabBarIcon: icon('newspaper-outline') }} />
      <Tabs.Screen name="clan" options={{ title: 'Clan', tabBarIcon: icon('people-outline') }} />
      <Tabs.Screen name="map" options={{ title: 'Kaart', tabBarIcon: icon('location-outline') }} />
      <Tabs.Screen name="achievements" options={{ title: 'Prestaties', tabBarIcon: icon('trophy-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profiel', tabBarIcon: icon('person-outline') }} />
    </Tabs>
  );
}
