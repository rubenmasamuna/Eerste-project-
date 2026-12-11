import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { ProfileFeed } from '@/features/posts/ProfileFeed';
import { useProfile } from '@/features/profile/ProfileProvider';
import { colors } from '@/theme';

// Tijdlijn: berichten van spelers uit je gym (en je clan), voor zover jij ze mag zien.
export default function Timeline() {
  const { profile, waiting } = useProfile();
  const [key, setKey] = useState(0);
  const hasHomeGym = !!profile?.home_gym_id;

  // Bij terugkomen op dit tabblad (bijvoorbeeld na een bericht op je profiel) de lijst verversen.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      setKey((k) => k + 1);
    }, []),
  );

  return (
    <Screen>
      <View style={styles.topBar}>
        <Text style={styles.title}>Tijdlijn</Text>
      </View>
      {!hasHomeGym ? (
        <Text style={styles.info}>
          {waiting
            ? `Zodra ${waiting.request_name} live is, zie je hier de berichten van je gym.`
            : 'Kies eerst een home gym om de tijdlijn te zien.'}
        </Text>
      ) : profile ? (
        <ProfileFeed
          meId={profile.id}
          showComposer
          refreshKey={key}
          header={<View style={{ height: 4 }} />}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  title: { color: colors.text, fontSize: 22, fontWeight: '800' },
  info: { color: colors.textMuted, textAlign: 'center', margin: 24, fontSize: 15 },
});
