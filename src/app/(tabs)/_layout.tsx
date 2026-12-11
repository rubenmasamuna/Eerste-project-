import { Ionicons } from '@expo/vector-icons';
import { Image, View, type ColorValue } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';

import { useProfile } from '@/features/profile/ProfileProvider';
import { colors } from '@/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function icon(name: IconName) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} size={size} color={color as string} />;
  };
}

// Je eigen profielfoto als icoon, zoals bij TikTok. Met een gekleurde rand als het tabblad actief is.
function AvatarIcon({ uri, focused }: { uri: string | null; focused: boolean }) {
  const style = {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: focused ? colors.accent : colors.border,
    backgroundColor: colors.surface,
  };
  return uri ? <Image source={{ uri }} style={style} /> : <View style={style} />;
}

// De knoppenbalk onderin: Tijdlijn, Clan, Kaart, Leaderboard, Prestaties en rechts je eigen profielfoto.
export default function TabsLayout() {
  const { profile } = useProfile();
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
      <Tabs.Screen name="leaderboard" options={{ title: 'Ranglijst', tabBarIcon: icon('podium-outline') }} />
      <Tabs.Screen name="achievements" options={{ title: 'Prestaties', tabBarIcon: icon('trophy-outline') }} />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profiel',
          tabBarIcon: ({ focused }) => <AvatarIcon uri={profile?.avatar_url ?? null} focused={focused} />,
        }}
      />
    </Tabs>
  );
}
