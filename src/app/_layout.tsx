import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';

import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { ProfileProvider, useProfile } from '@/features/profile/ProfileProvider';
import { colors } from '@/theme';

// Kiest welke schermen je mag zien:
// niet ingelogd -> inloggen, profiel niet af -> onboarding, geen home gym -> gym kiezen, anders de app.
function RootNavigator() {
  const { session, loading: authLoading } = useAuth();
  const { profile, waiting, loading: profileLoading } = useProfile();

  if (authLoading || (session && profileLoading)) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.background,
        }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const profileComplete = !!profile?.onboarded_at;
  // Wachten op een aanvraag telt als "klaar": je mag de app al gebruiken.
  const hasGender = !!profile?.gender;
  const hasHomeGym = !!profile?.home_gym_id || !!waiting;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" />
      </Stack.Protected>
      <Stack.Protected guard={!!session && !profileComplete}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={!!session && profileComplete && !hasGender}>
        <Stack.Screen name="gender" />
      </Stack.Protected>
      <Stack.Protected guard={!!session && profileComplete && hasGender && !hasHomeGym}>
        <Stack.Screen name="choose-gym" />
      </Stack.Protected>
      <Stack.Protected guard={!!session && profileComplete && hasGender && hasHomeGym}>
        <Stack.Screen name="index" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="map" />
        <Stack.Screen name="clan" />
        <Stack.Screen name="clans" />
        <Stack.Screen name="create-clan" />
      </Stack.Protected>
      <Stack.Protected guard={!!session && profileComplete && hasGender}>
        <Stack.Screen name="request-gym" />
        <Stack.Screen name="my-requests" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <ProfileProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </ProfileProvider>
    </AuthProvider>
  );
}
