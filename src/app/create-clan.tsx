import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { CLAN_KIND_LABEL, createClan, kindAllowedFor, myClan, type ClanKind, type MyClan } from '@/features/clans/api';
import { friendlyError, useProfile } from '@/features/profile/ProfileProvider';
import { colors } from '@/theme';

const KINDS: ClanKind[] = ['mixed', 'women', 'men'];

// Een clan oprichten bij je home gym.
export default function CreateClan() {
  const { profile } = useProfile();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<ClanKind>('mixed');
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState<MyClan | null>(null);

  useEffect(() => {
    myClan()
      .then(setCurrent)
      .catch(() => {});
  }, []);

  async function submit() {
    setBusy(true);
    try {
      await createClan(name, kind);
      router.replace('/clan');
    } catch (e) {
      Alert.alert('Clan starten mislukt', friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  function onCreate() {
    if (name.trim().length < 3) {
      Alert.alert('Naam ontbreekt', 'Een clannaam heeft minimaal 3 tekens.');
      return;
    }
    if (current) {
      Alert.alert('Je verlaat je huidige clan', `Je zit nu in ${current.name}. Met een nieuwe clan verlaat je die.`, [
        { text: 'Annuleren', style: 'cancel' },
        { text: 'Ja, ga door', onPress: submit },
      ]);
    } else {
      submit();
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Start een clan</Text>
        <Text style={styles.subtitle}>
          De clan hoort bij je home gym{profile?.home_gym ? ` (${profile.home_gym.name})` : ''}. Jij wordt de leider.
        </Text>

        <View style={styles.field}>
          <Text style={styles.label}>Naam van de clan</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            maxLength={24}
            placeholder="bijvoorbeeld Iron Wolves"
            placeholderTextColor={colors.textMuted}
            editable={!busy}
          />
          <Text style={styles.hint}>3 tot 24 tekens. Aanstootgevende namen worden niet toegelaten.</Text>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Type</Text>
          {KINDS.map((k) => {
            const allowed = kindAllowedFor(k, profile?.gender);
            return (
              <Button
                key={k}
                title={CLAN_KIND_LABEL[k]}
                variant={kind === k ? 'primary' : 'secondary'}
                disabled={!allowed || busy}
                onPress={() => setKind(k)}
                fullWidth
              />
            );
          })}
          <Text style={styles.hint}>
            Het type kun je later niet wijzigen. Een clan "alleen vrouwen" of "alleen mannen" is alleen beschikbaar als
            je dat in je profiel hebt ingevuld. Let op: iedereen die zo'n clan ziet, kan daaruit afleiden welk geslacht
            de leden hebben gekozen.
          </Text>
        </View>

        <Button title="Clan starten" onPress={onCreate} busy={busy} fullWidth />
        <Button title="Terug" variant="ghost" onPress={() => router.back()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 20 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 15, color: colors.textMuted },
  field: { gap: 8 },
  label: { fontSize: 15, fontWeight: '600', color: colors.text },
  hint: { fontSize: 12, color: colors.textMuted },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: 16,
  },
});
