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
        <Text style={styles.bold}>Waarom vragen we dit?</Text> Sommige clans zijn alleen voor vrouwen of alleen voor
        mannen. Om dat eerlijk te houden moeten we weten wie bij welk type past. We kunnen je keuze niet controleren,
        we vertrouwen erop dat je eerlijk bent.
      </Text>
      <Text style={styles.hint}>
        <Text style={styles.bold}>Wie ziet het?</Text> Je geslacht staat niet op je profiel en we tonen het nergens
        apart. Maar let op: zit je in een clan "alleen vrouwen" of "alleen mannen", dan kan iedereen die die clan
        ziet daaruit afleiden wat je hebt gekozen.
      </Text>
      <Text style={styles.hint}>
        <Text style={styles.bold}>Zeg ik liever niet:</Text> dan kun je alleen in gemengde clans. Je kunt je keuze later
        aanpassen in je profiel, zolang je niet in een clan zit waar je dan niet meer in past.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 15, fontWeight: '600', color: colors.text },
  options: { gap: 8 },
  hint: { fontSize: 12, color: colors.textMuted },
  bold: { fontWeight: '700', color: colors.text },
});
