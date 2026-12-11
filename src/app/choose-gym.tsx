import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/features/auth/AuthProvider';
import { formatAddress, type Gym } from '@/features/gyms/api';
import { GymMap } from '@/features/gyms/GymMap';
import { GymPicker } from '@/features/gyms/GymPicker';
import { friendlyError, useProfile } from '@/features/profile/ProfileProvider';
import { colors } from '@/theme';

// Laatste stap van de onboarding: kies je home gym. Daarna stuurt de navigatie je vanzelf door.
export default function ChooseGym() {
  const { signOut } = useAuth();
  const { updateProfile } = useProfile();
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<'list' | 'map'>('list');

  function onSelect(gym: Gym) {
    const address = formatAddress(gym);
    Alert.alert(
      'Dit wordt je home gym',
      `${gym.name}${address ? `\n${address}` : ''}\n\nWisselen van home gym kan nu nog niet in de app. Weet je het zeker?`,
      [
        { text: 'Annuleren', style: 'cancel' },
        { text: 'Ja, kies deze gym', onPress: () => save(gym) },
      ],
    );
  }

  async function save(gym: Gym) {
    setBusy(true);
    try {
      await updateProfile({ home_gym_id: gym.id });
    } catch (e) {
      Alert.alert('Opslaan mislukt', friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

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
        <Text style={styles.title}>Kies je home gym</Text>
        <Text style={styles.subtitle}>
          Hier train je het vaakst. Je clan en je scoreboard horen straks bij deze gym.
        </Text>
      </View>
      <View style={styles.tabs}>
        <View style={styles.tab}>
          <Button
            title="Zoeken"
            variant={view === 'list' ? 'primary' : 'secondary'}
            onPress={() => setView('list')}
            fullWidth
          />
        </View>
        <View style={styles.tab}>
          <Button
            title="Kaart"
            variant={view === 'map' ? 'primary' : 'secondary'}
            onPress={() => setView('map')}
            fullWidth
          />
        </View>
      </View>
      {view === 'list' ? <GymPicker onSelect={onSelect} disabled={busy} /> : <GymMap onChoose={onSelect} disabled={busy} />}
      <Button title="Mijn gym staat er niet bij" variant="secondary" onPress={() => router.push('/request-gym')} />
      <Button title="Uitloggen" variant="ghost" onPress={onSignOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 12, gap: 4 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 15, color: colors.textMuted },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 24, paddingBottom: 12 },
  tab: { flex: 1 },
});
