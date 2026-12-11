import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { colors } from '@/theme';

import type { Gender } from './ProfileProvider';

const OPTIONS: { value: Gender; label: string }[] = [
  { value: 'male', label: 'Man' },
  { value: 'female', label: 'Vrouw' },
  { value: 'undisclosed', label: 'Zeg ik liever niet' },
];

type Props = {
  value: Gender | null;
  onChange: (value: Gender) => void;
  disabled?: boolean;
};

// Keuze voor geslacht. Wordt alleen gebruikt voor clans "alleen vrouwen" / "alleen mannen".
export function GenderPicker({ value, onChange, disabled }: Props) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Geslacht</Text>
      <View style={styles.options}>
        {OPTIONS.map((o) => (
          <Button
            key={o.value}
            title={o.label}
            variant={value === o.value ? 'primary' : 'secondary'}
            onPress={() => onChange(o.value)}
            disabled={disabled}
            fullWidth
          />
        ))}
      </View>
      <Text style={styles.hint}>
        Dit zien anderen nooit. We gebruiken het alleen om te bepalen of je in een clan "alleen vrouwen" of "alleen
        mannen" mag. Kies je "zeg ik liever niet", dan kun je alleen in gemengde clans.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 15, fontWeight: '600', color: colors.text },
  options: { gap: 8 },
  hint: { fontSize: 12, color: colors.textMuted },
});
