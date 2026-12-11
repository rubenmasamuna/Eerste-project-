import { router } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/features/auth/AuthProvider';
import { colors } from '@/theme';

// Instellingen (tandwiel op je profiel).
export default function Settings() {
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
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Instellingen</Text>
        <Button title="Profiel wijzigen" onPress={() => router.push('/edit-profile')} fullWidth />
        <Button title="Mijn aanvragen" variant="secondary" onPress={() => router.push('/my-requests')} fullWidth />
        <Button title="Uitloggen" variant="secondary" onPress={onSignOut} fullWidth />
        <Button title="Terug" variant="ghost" onPress={() => router.back()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 12 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text, marginBottom: 8 },
});
