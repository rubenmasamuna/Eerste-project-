import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { pickFromLibrary, takeWithCamera } from '@/features/profile/avatar';

type Props = {
  /** Het adres van de gekozen foto (lokaal of van internet), of null als er nog geen is. */
  uri: string | null;
  onChange: (uri: string) => void;
  disabled?: boolean;
};

// Toont de profielfoto en laat je een foto kiezen uit de galerij of maken met de camera.
export function AvatarPicker({ uri, onChange, disabled }: Props) {
  async function run(action: () => Promise<string | null>) {
    try {
      const picked = await action();
      if (picked) onChange(picked);
    } catch (e) {
      Alert.alert('Foto kiezen mislukt', e instanceof Error ? e.message : 'Probeer het opnieuw.');
    }
  }

  return (
    <View style={styles.wrapper}>
      {uri ? (
        <Image source={{ uri }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.placeholder]}>
          <Text style={styles.placeholderText}>Geen foto</Text>
        </View>
      )}
      <View style={styles.buttons}>
        <Pressable
          style={[styles.button, disabled && styles.disabled]}
          disabled={disabled}
          onPress={() => run(pickFromLibrary)}>
          <Text style={styles.buttonText}>Kies uit galerij</Text>
        </Pressable>
        <Pressable
          style={[styles.button, disabled && styles.disabled]}
          disabled={disabled}
          onPress={() => run(takeWithCamera)}>
          <Text style={styles.buttonText}>Maak een foto</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', gap: 12 },
  avatar: { width: 120, height: 120, borderRadius: 60, backgroundColor: '#e0e0e0' },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  placeholderText: { color: '#777' },
  buttons: { flexDirection: 'row', gap: 8 },
  button: { backgroundColor: '#eee', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8 },
  buttonText: { fontWeight: '600' },
  disabled: { opacity: 0.5 },
});
