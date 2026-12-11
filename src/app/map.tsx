import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { GymMap } from '@/features/gyms/GymMap';
import { useProfile } from '@/features/profile/ProfileProvider';
import { colors } from '@/theme';

// Kaart met alle gyms in Nederland. Je home gym is gemarkeerd.
export default function MapScreen() {
  const { profile } = useProfile();
  return (
    <Screen>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>‹ Terug</Text>
        </Pressable>
        <Text style={styles.title}>Gyms op de kaart</Text>
      </View>
      <GymMap homeGymId={profile?.home_gym_id} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 12, gap: 8 },
  back: { fontSize: 16, color: colors.accent },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
});
