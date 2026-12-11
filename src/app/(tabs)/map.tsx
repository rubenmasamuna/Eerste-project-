import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { checkIn, myCheckinStats, type CheckinStats } from '@/features/checkin/api';
import { GymMap } from '@/features/gyms/GymMap';
import { useProfile } from '@/features/profile/ProfileProvider';

// Kaart met alle gyms in Nederland, met Check in en "Gym ontbreekt?". Je home gym is gemarkeerd.
export default function MapScreen() {
  const { profile } = useProfile();
  const hasHomeGym = !!profile?.home_gym_id;
  const [stats, setStats] = useState<CheckinStats | null>(null);
  const [busy, setBusy] = useState(false);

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
    setBusy(true);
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
      Alert.alert('Inchecken mislukt', (e as { message?: string })?.message ?? 'Probeer het opnieuw.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View style={styles.container}>
        <GymMap homeGymId={profile?.home_gym_id} />
        <View style={styles.floating} pointerEvents="box-none">
          {hasHomeGym ? (
            <Button
              title={stats?.checked_in_today ? 'Ingecheckt ✓' : 'Check in'}
              onPress={onCheckIn}
              busy={busy}
              disabled={!!stats?.checked_in_today}
            />
          ) : null}
          <Button title="Gym ontbreekt?" variant="secondary" onPress={() => router.push('/request-gym')} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  floating: { position: 'absolute', top: 12, right: 12, gap: 8, alignItems: 'flex-end' },
});
