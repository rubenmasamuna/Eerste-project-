import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { supabase } from '@/lib/supabase';

// Welkomstscherm na het inloggen.
export default function Welcome() {
  const { session, signOut } = useAuth();
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    // Haal je eigen profiel op (RLS zorgt dat je alleen je eigen rij ziet).
    supabase
      .from('profiles')
      .select('full_name')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        setName(data?.full_name ?? session.user.user_metadata?.full_name ?? null);
      });
  }, [session]);

  async function onSignOut() {
    try {
      await signOut();
    } catch (e) {
      Alert.alert('Uitloggen mislukt', e instanceof Error ? e.message : 'Probeer het opnieuw.');
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welkom{name ? `, ${name}` : ''}!</Text>
      <Text style={styles.subtitle}>Je bent ingelogd bij Gym Wars.</Text>
      <Pressable style={styles.button} onPress={onSignOut}>
        <Text style={styles.buttonText}>Uitloggen</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 28, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#666', marginBottom: 24 },
  button: { backgroundColor: '#333', paddingVertical: 14, paddingHorizontal: 28, borderRadius: 10 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
