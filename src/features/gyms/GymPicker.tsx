import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { colors, radius } from '@/theme';

import {
  findGymsNearMe,
  formatAddress,
  formatDistance,
  searchGyms,
  type Gym,
  type NearbyGym,
} from './api';

type Props = {
  onSelect: (gym: Gym) => void;
  disabled?: boolean;
};

type Row = Gym & { distance_m?: number };

// Zoek een gym op naam of plaats, of vind gyms in de buurt. Tik op een gym om hem te kiezen.
export function GymPicker({ onSelect, disabled }: Props) {
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [mode, setMode] = useState<'idle' | 'search' | 'nearby'>('idle');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0); // voorkomt dat een traag, oud antwoord een nieuwer antwoord overschrijft

  // Zoeken terwijl je typt, met een korte pauze.
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      if (mode === 'search') {
        setRows([]);
        setMode('idle');
      }
      return;
    }
    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await searchGyms(trimmed);
        if (id !== requestId.current) return;
        setRows(result);
        setMode('search');
      } catch (e) {
        if (id === requestId.current) setError(errorText(e));
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  async function onNearby() {
    const id = ++requestId.current;
    setQuery('');
    setLoading(true);
    setError(null);
    try {
      const result: NearbyGym[] = await findGymsNearMe();
      if (id !== requestId.current) return;
      setRows(result);
      setMode('nearby');
    } catch (e) {
      if (id === requestId.current) setError(errorText(e));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }

  const empty =
    !loading && !error && mode !== 'idle' && rows.length === 0
      ? mode === 'nearby'
        ? 'Geen gyms gevonden binnen 25 km. Probeer te zoeken op naam of plaats.'
        : 'Geen gyms gevonden. Controleer de spelling of zoek op een plaatsnaam.'
      : null;

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        value={query}
        onChangeText={setQuery}
        placeholder="Zoek op naam of plaats"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!disabled}
      />
      <Button title="Gyms bij mij in de buurt" variant="secondary" onPress={onNearby} disabled={disabled || loading} fullWidth />

      {loading ? <ActivityIndicator color={colors.accent} style={styles.spinner} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {empty ? <Text style={styles.hint}>{empty}</Text> : null}
      {mode === 'idle' && !loading && !error ? (
        <Text style={styles.hint}>
          Typ minstens 2 letters, of tik op de knop. Je locatie wordt eenmalig gebruikt en niet opgeslagen.
        </Text>
      ) : null}

      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        style={styles.list}
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            disabled={disabled}
            onPress={() => onSelect({ id: item.id, name: item.name, city: item.city, street: item.street })}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              {formatAddress(item) ? <Text style={styles.address}>{formatAddress(item)}</Text> : null}
            </View>
            {item.distance_m != null ? (
              <Text style={styles.distance}>{formatDistance(item.distance_m)}</Text>
            ) : null}
          </Pressable>
        )}
      />
    </View>
  );
}

function errorText(e: unknown): string {
  const err = e as { message?: string } | null;
  return err?.message ?? 'Er ging iets mis. Probeer het opnieuw.';
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 24, gap: 12 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    borderRadius: radius.small,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  spinner: { marginVertical: 8 },
  error: { color: colors.danger },
  hint: { color: colors.textMuted, fontSize: 13 },
  list: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  name: { color: colors.text, fontSize: 16, fontWeight: '600' },
  address: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  distance: { color: colors.accent, fontWeight: '600' },
});
