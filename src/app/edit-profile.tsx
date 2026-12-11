import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { ProfileForm } from '@/features/profile/ProfileForm';
import { colors } from '@/theme';

// Je eigen profiel bekijken en aanpassen.
export default function Profile() {
  return (
    <Screen>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>‹ Terug</Text>
        </Pressable>
        <Text style={styles.title}>Mijn profiel</Text>
      </View>
      <ProfileForm mode="edit" onDone={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 24, paddingTop: 16, gap: 8 },
  back: { fontSize: 16, color: colors.accent },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
});
