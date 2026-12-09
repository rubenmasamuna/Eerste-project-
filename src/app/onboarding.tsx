import { Alert, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/features/auth/AuthProvider';
import { ProfileForm } from '@/features/profile/ProfileForm';
import { colors } from '@/theme';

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
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Maak je profiel</Text>
        <Text style={styles.subtitle}>Nog een paar dingen, dan ben je klaar.</Text>
      </View>
      <ProfileForm mode="onboarding" />
      <Button title="Uitloggen" variant="ghost" onPress={onSignOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 24, paddingTop: 16, gap: 4 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 15, color: colors.textMuted },
});
