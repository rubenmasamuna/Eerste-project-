import { Image, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/theme';

import type { PublicProfile } from './api';

// Bovenkant van een profiel in Facebook-stijl: banner, foto, naam, gym, clan en stand.
export function ProfileHeader({ profile }: { profile: PublicProfile | null }) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.banner} />
      <View style={styles.avatarRow}>
        {profile?.avatar_url ? (
          <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={styles.avatar} />
        )}
      </View>
      <View style={styles.info}>
        <Text style={styles.name}>{profile?.username ?? ''}</Text>
        {profile?.gym_name ? (
          <Text style={styles.meta}>
            {profile.gym_name}
            {profile.gym_city ? `, ${profile.gym_city}` : ''}
          </Text>
        ) : null}
        {profile?.clan_name ? <Text style={styles.meta}>Clan: {profile.clan_name}</Text> : null}
        {profile?.weight_kg != null ? <Text style={styles.meta}>{profile.weight_kg} kg</Text> : null}
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{profile?.total_points ?? 0}</Text>
            <Text style={styles.statLabel}>punten</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{profile?.total_checkins ?? 0}</Text>
            <Text style={styles.statLabel}>check-ins</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 12 },
  banner: { height: 110, backgroundColor: '#1B2A4A', borderBottomColor: colors.accent, borderBottomWidth: 2 },
  avatarRow: { paddingHorizontal: 16, marginTop: -50 },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.surface,
    borderWidth: 3,
    borderColor: colors.background,
  },
  info: { paddingHorizontal: 16, paddingTop: 8, gap: 2 },
  name: { color: colors.text, fontSize: 24, fontWeight: '800' },
  meta: { color: colors.textMuted, fontSize: 15 },
  stats: { flexDirection: 'row', gap: 12, marginTop: 12 },
  stat: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.medium,
    paddingVertical: 10,
  },
  statValue: { color: colors.text, fontSize: 20, fontWeight: '800' },
  statLabel: { color: colors.textMuted, fontSize: 12 },
});
