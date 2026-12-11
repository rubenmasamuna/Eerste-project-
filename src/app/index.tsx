import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Image, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { Screen } from '@/components/Screen';
import { checkIn, myCheckinStats, type CheckinStats } from '@/features/checkin/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { useProfile } from '@/features/profile/ProfileProvider';
import { colors } from '@/theme';

// Welkomstscherm na het inloggen.
export default function Welcome() {
  const { signOut } = useAuth();
  const { profile, waiting } = useProfile();
  const name = profile?.username ?? profile?.full_name ?? null;

  async function onSignOut() {
    try {
      await signOut();
    } catch (e) {
      Alert.alert('Uitloggen mislukt', e instanceof Error ? e.message : 'Probeer het opnieuw.');
    }
  }

  const [stats, setStats] = useState<CheckinStats | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);
  const hasHomeGym = !!profile?.home_gym_id;

  const loadStats = useCallback(async () => {
    try {
      setStats(await myCheckinStats());
    } catch (e) {
      console.warn('Check-in stand laden mislukt:', e instanceof Error ? e.message : e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (hasHomeGym) loadStats();
    }, [hasHomeGym, loadStats]),
  );

  async function onCheckIn() {
    setCheckingIn(true);
    try {
      const res = await checkIn();
      if (res.result === 'ok') {
        Alert.alert('Ingecheckt!', `+${res.points} punten. Je zit nu op ${res.total_points} punten (${res.total_checkins} check-ins).`);
      } else if (res.result === 'too_far') {
        Alert.alert(
          'Je bent nog niet bij je gym',
          res.distance_m != null
            ? `Je bent ongeveer ${res.distance_m} meter van je home gym. Kom binnen ${res.radius_m} meter om in te checken.`
            : 'Kom dichter bij je home gym om in te checken.',
        );
      } else {
        Alert.alert('Al ingecheckt', 'Je hebt vandaag al ingecheckt. Morgen weer!');
      }
      await loadStats();
    } catch (e) {
      Alert.alert('Inchecken mislukt', e instanceof Error ? e.message : (e as { message?: string })?.message ?? 'Probeer het opnieuw.');
    } finally {
      setCheckingIn(false);
    }
  }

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

  return (
    <Screen animated>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.logo}>
          <Logo fraction={0.68} />
        </View>
        {profile?.avatar_url ? (
          <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
        ) : null}
        <Text style={styles.title}>Welkom{name ? `, ${name}` : ''}!</Text>
        <Text style={styles.subtitle}>
          {profile?.home_gym
            ? `Word jij de beste van ${profile.home_gym.name}?`
            : waiting
              ? `Word jij de beste van ${waiting.request_name}?`
              : 'Je bent ingelogd bij Apex Society.'}
        </Text>
        {!profile?.home_gym && waiting ? (
          <View style={styles.waitBox}>
            <Text style={styles.waitText}>
              Je gym wacht op steun: {waiting.supporters} van {waiting.needed}
            </Text>
            <Button title="Vraag je gymvrienden om steun" onPress={onShare} fullWidth />
          </View>
        ) : null}
        {hasHomeGym ? (
          <View style={styles.waitBox}>
            <Button
              title={stats?.checked_in_today ? 'Vandaag ingecheckt ✓' : 'Check in'}
              onPress={onCheckIn}
              busy={checkingIn}
              disabled={!!stats?.checked_in_today}
              fullWidth
            />
            {stats ? (
              <Text style={styles.waitText}>
                {stats.total_points} punten · {stats.total_checkins} check-ins
              </Text>
            ) : null}
          </View>
        ) : null}
        <Button title="Gyms op de kaart" onPress={() => router.push('/map')} fullWidth />
        <Button title="Mijn clan" onPress={() => router.push('/clan')} fullWidth />
        <Button title="Gym ontbreekt? Vraag hem aan" variant="secondary" onPress={() => router.push('/request-gym')} fullWidth />
        <Button title="Mijn aanvragen" variant="secondary" onPress={() => router.push('/my-requests')} fullWidth />
        <Button title="Mijn profiel" variant="secondary" onPress={() => router.push('/profile')} fullWidth />
        <Button title="Uitloggen" variant="secondary" onPress={onSignOut} fullWidth />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  logo: { marginBottom: 8 },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  title: { fontSize: 28, fontWeight: '800', textAlign: 'center', color: colors.text },
  waitBox: { width: '100%', gap: 10, marginBottom: 12 },
  waitText: { color: colors.text, textAlign: 'center', fontWeight: '700' },
  subtitle: { fontSize: 16, color: colors.textMuted, marginBottom: 24 },
});
