import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { myCheckinStats, type CheckinStats } from '@/features/checkin/api';
import { myClan, type MyClan } from '@/features/clans/api';
import { useProfile } from '@/features/profile/ProfileProvider';
import { colors, radius } from '@/theme';

// Jouw profiel: foto, naam, gym, clan en stand. Rechtsboven het tandwiel voor instellingen.
export default function ProfileTab() {
  const { profile, waiting } = useProfile();
  const [stats, setStats] = useState<CheckinStats | null>(null);
  const [clan, setClan] = useState<MyClan | null>(null);
  const hasHomeGym = !!profile?.home_gym_id;

  useFocusEffect(
    useCallback(() => {
      if (!hasHomeGym) return;
      myCheckinStats().then(setStats).catch(() => {});
      myClan().then(setClan).catch(() => {});
    }, [hasHomeGym]),
  );

  async function onShare() {
    if (!waiting) return;
    try {
      await Share.share({
        message: `Ik heb ${waiting.request_name} aangevraagd in Apex Society. Train jij daar ook? Steun de aanvraag in de app.`,
      });
    } catch {
      // Delen geannuleerd of mislukt: niets aan de hand.
    }
  }

  const name = profile?.username ?? profile?.full_name ?? '';
  const gymName = profile?.home_gym?.name ?? waiting?.request_name ?? null;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Profiel</Text>
        <Pressable onPress={() => router.push('/settings')} hitSlop={12} accessibilityLabel="Instellingen">
          <Ionicons name="settings-outline" size={26} color={colors.text} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.container}>
        {profile?.avatar_url ? <Image source={{ uri: profile.avatar_url }} style={styles.avatar} /> : <View style={styles.avatar} />}
        <Text style={styles.name}>{name}</Text>
        {gymName ? (
          <Text style={styles.meta}>
            {profile?.home_gym ? gymName : `${gymName} (wacht op steun)`}
          </Text>
        ) : null}
        {clan ? <Text style={styles.meta}>Clan: {clan.name}</Text> : null}

        {hasHomeGym ? (
          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{stats?.total_points ?? 0}</Text>
              <Text style={styles.statLabel}>punten</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{stats?.total_checkins ?? 0}</Text>
              <Text style={styles.statLabel}>check-ins</Text>
            </View>
          </View>
        ) : null}

        {!profile?.home_gym && waiting ? (
          <View style={styles.card}>
            <Text style={styles.cardText}>
              Je gym wacht op steun: {waiting.supporters} van {waiting.needed}
            </Text>
            <Button title="Vraag je gymvrienden om steun" onPress={onShare} fullWidth />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 16 },
  title: { color: colors.text, fontSize: 26, fontWeight: '800' },
  container: { padding: 24, gap: 12, alignItems: 'center' },
  avatar: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  name: { color: colors.text, fontSize: 24, fontWeight: '800' },
  meta: { color: colors.textMuted, fontSize: 15 },
  stats: { flexDirection: 'row', gap: 12, marginTop: 8, width: '100%' },
  stat: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.medium,
    paddingVertical: 14,
  },
  statValue: { color: colors.text, fontSize: 24, fontWeight: '800' },
  statLabel: { color: colors.textMuted, fontSize: 13 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.medium,
    padding: 16,
    gap: 10,
    width: '100%',
  },
  cardText: { color: colors.text, fontWeight: '700', textAlign: 'center' },
});
