import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { colors, radius } from '@/theme';

// Ranglijst (leaderboard) per gym. Komt in stap 7.
export default function Leaderboard() {
  return (
    <Screen>
      <View style={styles.container}>
        <Text style={styles.header}>Ranglijst</Text>
        <View style={styles.card}>
          <Text style={styles.title}>Komt binnenkort</Text>
          <Text style={styles.text}>
            Hier zie je straks de top 50 clans van je gym, met de clanscore en de stand van het seizoen.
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
