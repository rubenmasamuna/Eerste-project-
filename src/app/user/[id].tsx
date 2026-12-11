import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { publicProfile, type PublicProfile } from '@/features/posts/api';
import { ProfileFeed } from '@/features/posts/ProfileFeed';
import { ProfileHeader } from '@/features/posts/ProfileHeader';
import { useProfile } from '@/features/profile/ProfileProvider';
import { colors } from '@/theme';

// Het profiel van een andere speler, met de berichten die jij mag zien.
export default function UserProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useProfile();
  const [data, setData] = useState<PublicProfile | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!id) return;
    publicProfile(id)
      .then((p) => {
        setData(p);
        setMissing(!p);
      })
      .catch(() => setMissing(true));
  }, [id]);

  return (
    <Screen>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Terug">
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>{data?.username ?? 'Profiel'}</Text>
      </View>
      {missing ? (
        <Text style={styles.missing}>Dit profiel is niet gevonden.</Text>
      ) : id && profile ? (
        <ProfileFeed userId={id} meId={profile.id} header={<ProfileHeader profile={data} />} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 8 },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  missing: { color: colors.textMuted, textAlign: 'center', marginTop: 32 },
});
