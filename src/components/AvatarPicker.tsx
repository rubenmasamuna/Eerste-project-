import { Alert, Image, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { pickFromLibrary, takeWithCamera } from '@/features/profile/avatar';
import { colors } from '@/theme';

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
        <Button
          title="Kies uit galerij"
          variant="secondary"
          disabled={disabled}
          onPress={() => run(pickFromLibrary)}
        />
        <Button
          title="Maak een foto"
          variant="secondary"
          disabled={disabled}
          onPress={() => run(takeWithCamera)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', gap: 12 },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  placeholderText: { color: colors.textMuted },
  buttons: { flexDirection: 'row', gap: 8 },
});
