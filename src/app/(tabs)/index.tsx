import { StyleSheet, Text, View } from 'react-native';

import { Logo } from '@/components/Logo';
import { Screen } from '@/components/Screen';
import { colors, radius } from '@/theme';

// Tijdlijn (social hub). De posts komen in stap 10.
export default function Timeline() {
  return (
    <Screen animated dim={0.65}>
      <View style={styles.container}>
        <Logo fraction={0.35} />
        <View style={styles.card}>
          <Text style={styles.title}>Tijdlijn</Text>
          <Text style={styles.text}>
            Hier komen straks de posts van leden van je gym en je clan, met likes en reacties. Dit komt binnenkort.
          </Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 24 },
  card: {
    backgroundColor: 'rgba(21, 27, 43, 0.85)',
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.medium,
    padding: 20,
    gap: 8,
    width: '100%',
  },
  title: { color: colors.text, fontSize: 22, fontWeight: '800' },
  text: { color: colors.textMuted, fontSize: 15, lineHeight: 21 },
});
