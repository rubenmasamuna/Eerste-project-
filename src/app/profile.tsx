import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ProfileForm } from '@/features/profile/ProfileForm';

// Je eigen profiel bekijken en aanpassen.
export default function Profile() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>‹ Terug</Text>
        </Pressable>
        <Text style={styles.title}>Mijn profiel</Text>
      </View>
      <ProfileForm mode="edit" onDone={() => router.back()} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 24, paddingTop: 16, gap: 8 },
  back: { fontSize: 16, color: '#1a73e8' },
  title: { fontSize: 26, fontWeight: '800' },
});
