import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { publicProfile, type PublicProfile } from '@/features/posts/api';
import { ProfileFeed } from '@/features/posts/ProfileFeed';
import { ProfileHeader } from '@/features/posts/ProfileHeader';
import { useProfile } from '@/features/profile/ProfileProvider';
import { colors, radius } from '@/theme';

// Jouw eigen profiel in Facebook-stijl: kop, vak om iets te delen en je berichten.
export default function ProfileTab() {
  const { profile, waiting } = useProfile();
  const [data, setData] = useState<PublicProfile | null>(null);
  const [feedKey, setFeedKey] = useState(0);
  const meId = profile?.id ?? '';

  const loadProfile = useCallback(() => {
    if (!meId) return;
    publicProfile(meId)
      .then(setData)
      .catch((e) => console.warn('Profiel laden mislukt:', e?.message));
  }, [meId]);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile]),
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

  return (
    <Screen>
      <View style={styles.topBar}>
        <Text style={styles.title}>Profiel</Text>
        <Pressable onPress={() => router.push('/settings')} hitSlop={12} accessibilityLabel="Instellingen">
          <Ionicons name="settings-outline" size={26} color={colors.text} />
        </Pressable>
      </View>
      {meId ? (
        <ProfileFeed
          userId={meId}
          meId={meId}
          showComposer={!!profile?.home_gym_id}
          refreshKey={feedKey}
          onRefresh={loadProfile}
          header={
            <View>
              <ProfileHeader profile={data} />
              {!profile?.home_gym && waiting ? (
                <View style={styles.waitCard}>
                  <Text style={styles.waitText}>
                    {waiting.request_name} wacht op steun: {waiting.supporters} van {waiting.needed}
                  </Text>
                  <Button title="Vraag je gymvrienden om steun" onPress={onShare} fullWidth />
                </View>
              ) : null}
            </View>
          }
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: { color: colors.text, fontSize: 22, fontWeight: '800' },
  waitCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.medium,
    padding: 14,
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  waitText: { color: colors.text, fontWeight: '700', textAlign: 'center' },
});
