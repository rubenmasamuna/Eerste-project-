import { router } from 'expo-router';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { useProfile } from '@/features/profile/ProfileProvider';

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
    <View style={styles.container}>
      {profile?.avatar_url ? <Image source={{ uri: profile.avatar_url }} style={styles.avatar} /> : null}
      <Text style={styles.title}>Welkom{name ? `, ${name}` : ''}!</Text>
      <Text style={styles.subtitle}>Je bent ingelogd bij Gym Wars.</Text>
      <Pressable style={styles.primary} onPress={() => router.push('/profile')}>
        <Text style={styles.buttonText}>Mijn profiel</Text>
      </Pressable>
      <Pressable style={styles.button} onPress={onSignOut}>
        <Text style={styles.buttonText}>Uitloggen</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  avatar: { width: 96, height: 96, borderRadius: 48, backgroundColor: '#e0e0e0' },
  title: { fontSize: 28, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#666', marginBottom: 24 },
  primary: { backgroundColor: '#1a73e8', paddingVertical: 14, paddingHorizontal: 28, borderRadius: 10 },
  button: { backgroundColor: '#333', paddingVertical: 14, paddingHorizontal: 28, borderRadius: 10 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
