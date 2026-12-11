import { router } from 'expo-router';
import { Alert, Image, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/features/auth/AuthProvider';
import { useProfile } from '@/features/profile/ProfileProvider';
import { colors } from '@/theme';

// Welkomstscherm na het inloggen.
export default function Welcome() {
  const { signOut } = useAuth();
  const { profile } = useProfile();
  const name = profile?.username ?? profile?.full_name ?? null;

  async function onSignOut() {
    try {
      await signOut();
    } catch (e) {
      Alert.alert('Uitloggen mislukt', e instanceof Error ? e.message : 'Probeer het opnieuw.');
    }
  }

  return (
    <Screen animated>
      <View style={styles.container}>
        {profile?.avatar_url ? (
          <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
        ) : null}
        <Text style={styles.title}>Welkom{name ? `, ${name}` : ''}!</Text>
        <Text style={styles.subtitle}>
          {profile?.home_gym ? `Word jij de beste van ${profile.home_gym.name}?` : 'Je bent ingelogd bij Gym Wars.'}
        </Text>
        <Button title="Gyms op de kaart" onPress={() => router.push('/map')} fullWidth />
        <Button title="Mijn profiel" variant="secondary" onPress={() => router.push('/profile')} fullWidth />
        <Button title="Uitloggen" variant="secondary" onPress={onSignOut} fullWidth />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  title: { fontSize: 28, fontWeight: '800', textAlign: 'center', color: colors.text },
  subtitle: { fontSize: 16, color: colors.textMuted, marginBottom: 24 },
});
