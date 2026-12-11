import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/features/auth/AuthProvider';
import { colors } from '@/theme';

export default function Login() {
  const { signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onPress() {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Er ging iets mis bij het inloggen.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen animated dim={0.2}>
      <View style={styles.container}>
        <Image source={require('../../assets/images/logo.png')} style={styles.logo} resizeMode="contain" />
        <Text style={styles.subtitle}>Vorm een clan. Claim je gym.</Text>

        <Button title="Inloggen met Google" onPress={onPress} busy={busy} fullWidth />

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  logo: { width: '90%', aspectRatio: 1000 / 330 },
  subtitle: { fontSize: 16, color: colors.textMuted, marginBottom: 32 },
  error: { color: colors.danger, textAlign: 'center', marginTop: 12 },
});
