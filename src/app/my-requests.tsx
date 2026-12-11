import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { cancelRequest, myRequests, type MyRequest } from '@/features/gyms/requests';
import { friendlyError, useProfile } from '@/features/profile/ProfileProvider';
import { colors, radius } from '@/theme';

const STATUS: Record<MyRequest['status'], string> = {
  pending: 'Wacht op steun',
  approved: 'Live',
  expired: 'Verlopen',
  cancelled: 'Ingetrokken',
  rejected: 'Afgewezen',
};

// Overzicht van gyms die jij hebt aangevraagd of steunt.
export default function MyRequests() {
  const { refresh } = useProfile();
  const [items, setItems] = useState<MyRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setItems(await myRequests());
    } catch (e) {
      setError(friendlyError(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function onCancel(r: MyRequest) {
    Alert.alert('Aanvraag intrekken?', `${r.request_name} wordt niet meer aangevraagd.`, [
      { text: 'Nee', style: 'cancel' },
      {
        text: 'Ja, intrekken',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelRequest(r.request_id);
            await Promise.all([load(), refresh()]);
          } catch (e) {
            Alert.alert('Intrekken mislukt', friendlyError(e));
          }
        },
      },
    ]);
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Mijn aanvragen</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {items === null && !error ? <ActivityIndicator color={colors.accent} /> : null}
        {items?.length === 0 ? <Text style={styles.meta}>Je hebt nog geen aanvragen.</Text> : null}
        {items?.map((r) => (
          <View key={r.request_id} style={styles.card}>
            <Text style={styles.name}>{r.request_name}</Text>
            <Text style={styles.meta}>
              {[r.request_city, STATUS[r.status]].filter(Boolean).join(' · ')}
              {r.status === 'pending' ? ` · steun ${r.supporters} van ${r.needed}` : ''}
            </Text>
            {r.status === 'pending' ? (
              <Text style={styles.meta}>
                Verloopt op {new Date(r.expires_at).toLocaleDateString('nl-NL')}
                {r.wants_as_home ? ' · wordt je home gym' : ''}
              </Text>
            ) : null}
            {r.status === 'pending' && r.is_requester && r.supporters <= 1 ? (
              <Button title="Intrekken" variant="secondary" onPress={() => onCancel(r)} fullWidth />
            ) : null}
          </View>
        ))}
        <Button title="Nog een gym aanvragen" onPress={() => router.push('/request-gym')} fullWidth />
        <Button title="Terug" variant="ghost" onPress={() => router.back()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 12 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  error: { color: colors.danger },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 6,
  },
  name: { color: colors.text, fontSize: 17, fontWeight: '700' },
  meta: { color: colors.textMuted, fontSize: 14 },
});
