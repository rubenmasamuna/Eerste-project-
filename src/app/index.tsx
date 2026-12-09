import { StyleSheet, Text, View } from 'react-native';

// Tijdelijk startscherm. In een volgend onderdeel komt hier het inlogscherm.
export default function Index() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Gym Wars</Text>
      <Text style={styles.subtitle}>De kantine van je gym</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 32, fontWeight: '800' },
  subtitle: { fontSize: 16, marginTop: 8, color: '#666' },
});
