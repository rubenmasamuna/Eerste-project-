import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import {
  CLAN_KIND_LABEL,
  cancelJoinRequest,
  clansInGym,
  kindAllowedFor,
  myClan,
  myJoinRequest,
  requestJoinClan,
  type ClanListItem,
  type MyClan,
  type MyJoinRequest,
} from '@/features/clans/api';
import { friendlyError, useProfile } from '@/features/profile/ProfileProvider';
import { colors, radius } from '@/theme';

// Alle clans van jouw home gym.
export default function Clans() {
  const { profile } = useProfile();
  const gymId = profile?.home_gym_id ?? null;
  const [clans, setClans] = useState<ClanListItem[] | null>(null);
  const [mine, setMine] = useState<MyClan | null>(null);
  const [request, setRequest] = useState<MyJoinRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!gymId) {
      setClans([]);
      return;
    }
    try {
      setError(null);
      const [list, m, r] = await Promise.all([clansInGym(gymId), myClan(), myJoinRequest()]);
      setClans(list);
      setMine(m);
      setRequest(r);
    } catch (e) {
      setError(friendlyError(e));
    }
  }, [gymId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function doRequest(c: ClanListItem) {
    setBusy(true);
    try {
      await requestJoinClan(c.id);
      Alert.alert('Aanvraag verstuurd', `De leider van ${c.name} beoordeelt je aanvraag.`);
      await load();
    } catch (e) {
      Alert.alert('Aanvragen mislukt', friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  function onRequest(c: ClanListItem) {
    if (mine) {
      Alert.alert('Je verlaat je huidige clan', `Word je geaccepteerd, dan verlaat je ${mine.name}.`, [
        { text: 'Annuleren', style: 'cancel' },
        { text: 'Toch aanvragen', onPress: () => doRequest(c) },
      ]);
    } else {
      doRequest(c);
    }
  }

  async function onCancel() {
    if (!request) return;
    setBusy(true);
    try {
      await cancelJoinRequest(request.request_id);
      await load();
    } catch (e) {
      Alert.alert('Intrekken mislukt', friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Clans van {profile?.home_gym?.name ?? 'jouw gym'}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {clans === null && !error ? <ActivityIndicator color={colors.accent} /> : null}

        {clans?.length === 0 && !error ? (
          <View style={styles.card}>
            <Text style={styles.name}>Nog niet geclaimd</Text>
            <Text style={styles.meta}>Er is hier nog geen clan. Start de eerste clan van deze gym!</Text>
          </View>
        ) : null}

        {clans?.map((c) => {
          const allowed = kindAllowedFor(c.kind, profile?.gender);
          const isMine = mine?.id === c.id;
          const full = c.member_count >= c.max_members;
          return (
            <View key={c.id} style={styles.card}>
              <Text style={styles.name}>{c.name}</Text>
              <Text style={styles.meta}>
                {CLAN_KIND_LABEL[c.kind]} · {c.member_count} van {c.max_members} leden
                {c.leader_username ? ` · leider ${c.leader_username}` : ''}
              </Text>
              {isMine ? (
                <Text style={styles.badge}>Jouw clan</Text>
              ) : c.has_invite ? (
                <Button title="Je bent uitgenodigd: bekijk" onPress={() => router.push('/clan')} fullWidth />
              ) : c.has_request ? (
                <Button title="Aanvraag intrekken" variant="secondary" onPress={onCancel} disabled={busy} fullWidth />
              ) : !allowed ? (
                <Text style={styles.meta}>Niet beschikbaar voor jouw profiel.</Text>
              ) : full ? (
                <Text style={styles.meta}>Deze clan is vol.</Text>
              ) : (
                <Button
                  title="Vraag lidmaatschap aan"
                  onPress={() => onRequest(c)}
                  disabled={busy || (!!request && !c.has_request)}
                  fullWidth
                />
              )}
            </View>
          );
        })}

        {request ? (
          <Text style={styles.meta}>Je hebt een open aanvraag bij {request.clan_name}. Je kunt er maar één tegelijk hebben.</Text>
        ) : null}

        <Button title="Start een clan" onPress={() => router.push('/create-clan')} fullWidth />
        <Button title="Terug" variant="ghost" onPress={() => router.back()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 12 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  error: { color: colors.danger },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  name: { color: colors.text, fontSize: 17, fontWeight: '700' },
  meta: { color: colors.textMuted, fontSize: 14 },
  badge: { color: colors.accent, fontWeight: '700' },
});
