import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { colors, radius } from '@/theme';

// Prestaties: badges en titels. Komt in stap 8.
export default function Achievements() {
  return (
    <Screen>
      <View style={styles.container}>
        <Text style={styles.header}>Prestaties</Text>
        <View style={styles.card}>
          <Text style={styles.title}>Komt binnenkort</Text>
          <Text style={styles.text}>
            Hier zie je straks je badges (brons tot diamant) en de titels van jou en je clan.
          </Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 16 },
  header: { color: colors.text, fontSize: 26, fontWeight: '800' },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.medium,
    padding: 20,
    gap: 8,
  },
  title: { color: colors.text, fontSize: 18, fontWeight: '700' },
  text: { color: colors.textMuted, fontSize: 15, lineHeight: 21 },
});
