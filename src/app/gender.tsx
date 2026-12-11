import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { GenderPicker } from '@/features/profile/GenderPicker';
import { friendlyError, useProfile, type Gender } from '@/features/profile/ProfileProvider';
import { colors } from '@/theme';

// Voor bestaande gebruikers die nog geen geslacht hebben ingevuld (nodig voor clans).
export default function GenderScreen() {
  const { updateProfile } = useProfile();
  const [gender, setGender] = useState<Gender | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSave() {
    if (!gender) {
      Alert.alert('Kies een optie', 'Je mag "zeg ik liever niet" kiezen.');
      return;
    }
    setBusy(true);
    try {
      await updateProfile({ gender });
    } catch (e) {
      Alert.alert('Opslaan mislukt', friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Nog één vraag</Text>
        <Text style={styles.subtitle}>Voor clans hebben we nog één gegeven van je nodig.</Text>
        <GenderPicker value={gender} onChange={setGender} disabled={busy} />
        <Button title="Opslaan" onPress={onSave} busy={busy} fullWidth />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 20 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 15, color: colors.textMuted },
});
