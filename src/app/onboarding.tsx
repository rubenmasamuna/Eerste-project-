import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/AuthProvider';
import { ProfileForm } from '@/features/profile/ProfileForm';

// Eerste keer na het inloggen: maak je profiel af. Daarna stuurt de navigatie je vanzelf door.
export default function Onboarding() {
  const { signOut } = useAuth();

  async function onSignOut() {
    try {
      await signOut();
    } catch (e) {
      Alert.alert('Uitloggen mislukt', e instanceof Error ? e.message : 'Probeer het opnieuw.');
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Maak je profiel</Text>
        <Text style={styles.subtitle}>Nog een paar dingen, dan ben je klaar.</Text>
      </View>
      <ProfileForm mode="onboarding" />
      <Pressable style={styles.signOut} onPress={onSignOut}>
        <Text style={styles.signOutText}>Uitloggen</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 24, paddingTop: 16, gap: 4 },
  title: { fontSize: 26, fontWeight: '800' },
  subtitle: { fontSize: 15, color: '#666' },
  signOut: { alignItems: 'center', padding: 12 },
  signOutText: { color: '#666', textDecorationLine: 'underline' },
});
