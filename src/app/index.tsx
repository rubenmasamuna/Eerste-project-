import { router } from 'expo-router';
import { Alert, Image, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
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

  async function onShare() {
    if (!waiting) return;
    try {
      await Share.share({
        message: `Ik heb ${waiting.request_name} aangevraagd in Apex Society. Train jij daar ook? Steun de aanvraag in de app: Vorm een clan. Claim je gym.`,
      });
    } catch {
      // Delen geannuleerd of mislukt: niets aan de hand.
    }
  }

  return (
    <Screen animated>
      <ScrollView contentContainerStyle={styles.container}>
        <Image source={require('../../assets/images/logo.png')} style={styles.logo} resizeMode="contain" />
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
  logo: { width: '85%', aspectRatio: 1000 / 330, marginBottom: 8 },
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
