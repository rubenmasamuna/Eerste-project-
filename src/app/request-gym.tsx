import {
  Camera,
  GeoJSONSource,
  Layer,
  Map as MapLibreMap,
  type CameraRef,
} from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { formatDistance } from '@/features/gyms/api';
import { MAP_STYLE_URL, NETHERLANDS_CENTER, NETHERLANDS_ZOOM } from '@/features/gyms/mapStyle';
import {
  createRequest,
  nearbyRequests,
  supportRequest,
  type NearbyRequest,
  type RequestResult,
} from '@/features/gyms/requests';
import { friendlyError, useProfile } from '@/features/profile/ProfileProvider';
import { colors, radius } from '@/theme';

type Pin = { lat: number; lon: number };

// Een gym aanvragen die er nog niet bij staat: tik op de kaart waar hij zit, vul de naam in.
export default function RequestGym() {
  const { profile, refresh } = useProfile();
  const hasHome = !!profile?.home_gym_id;
  const cameraRef = useRef<CameraRef>(null);

  const [pin, setPin] = useState<Pin | null>(null);
  const [nearby, setNearby] = useState<NearbyRequest[]>([]);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [asHome, setAsHome] = useState(true);
  const [busy, setBusy] = useState(false);

  // Haal aanvragen op rond de gekozen plek (zodat je kunt aansluiten bij een bestaande).
  useEffect(() => {
    if (!pin) {
      setNearby([]);
      return;
    }
    let cancelled = false;
    nearbyRequests(pin.lat, pin.lon)
      .then((r) => {
        if (!cancelled) setNearby(r);
      })
      .catch((e) => console.warn('Aanvragen laden mislukt:', e?.message));
    return () => {
      cancelled = true;
    };
  }, [pin]);

  const pinData = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: pin
        ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [pin.lon, pin.lat] }, properties: {} }]
        : [],
    }),
    [pin],
  );

  const requestsData = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: nearby.map((r) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [r.lon, r.lat] },
        properties: { id: r.id },
      })),
    }),
    [nearby],
  );

  async function useMyLocation() {
    try {
      // Eenmalig, alleen om de kaart te openen. De locatie wordt niet bewaard.
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Geen toegang', 'Tik gewoon op de kaart waar de gym zit.');
        return;
      }
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setPin({ lat: p.coords.latitude, lon: p.coords.longitude });
      cameraRef.current?.easeTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 15, duration: 600 });
    } catch (e) {
      Alert.alert('Locatie ophalen mislukt', friendlyError(e));
    }
  }

  const finish = useCallback(
    async (res: RequestResult) => {
      await refresh();
      const text =
        res.result === 'approved'
          ? 'Je gym is live!'
          : `Aanvraag gelukt. Steun: ${res.supporters} van ${res.needed}.`;
      Alert.alert('Gelukt', text, [
        {
          text: 'OK',
          onPress: () => {
            if (router.canGoBack()) router.back();
            else router.replace('/');
          },
        },
      ]);
    },
    [refresh],
  );

  async function onSubmit() {
    if (!pin) {
      Alert.alert('Kies een plek', 'Tik op de kaart waar de gym zit.');
      return;
    }
    if (name.trim().length < 2) {
      Alert.alert('Naam ontbreekt', 'Vul de naam van de gym in.');
      return;
    }
    setBusy(true);
    try {
      const res = await createRequest(name.trim(), city.trim(), pin.lat, pin.lon, !hasHome && asHome);
      await finish(res);
    } catch (e) {
      Alert.alert('Aanvragen mislukt', friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  async function onSupport(r: NearbyRequest) {
    setBusy(true);
    try {
      const res = await supportRequest(r.id, !hasHome && asHome);
      await finish(res);
    } catch (e) {
      Alert.alert('Steunen mislukt', friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Gym aanvragen</Text>
        <Text style={styles.subtitle}>Tik op de kaart waar je gym zit.</Text>
      </View>
      <View style={styles.mapBox}>
        <MapLibreMap
          style={StyleSheet.absoluteFill}
          mapStyle={MAP_STYLE_URL}
          onPress={(e) => {
            const [lon, lat] = e.nativeEvent.lngLat as [number, number];
            setPin({ lat, lon });
          }}>
          <Camera
            ref={cameraRef}
            initialViewState={{ center: NETHERLANDS_CENTER, zoom: NETHERLANDS_ZOOM }}
            minZoom={4}
            maxZoom={19}
          />
          <GeoJSONSource id="pending-requests" data={requestsData}>
            <Layer
              type="circle"
              id="pending-requests-points"
              style={{
                circleColor: '#FFB020',
                circleRadius: 8,
                circleStrokeColor: '#FFFFFF',
                circleStrokeWidth: 2,
              }}
            />
          </GeoJSONSource>
          <GeoJSONSource id="request-pin" data={pinData}>
            <Layer
              type="circle"
              id="request-pin-point"
              style={{
                circleColor: colors.accent,
                circleRadius: 11,
                circleStrokeColor: '#FFFFFF',
                circleStrokeWidth: 3,
              }}
            />
          </GeoJSONSource>
        </MapLibreMap>
        <Text style={styles.attribution}>© OpenStreetMap-bijdragers</Text>
      </View>

      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        <Button title="Gebruik mijn locatie" variant="secondary" onPress={useMyLocation} fullWidth />

        {nearby.length > 0 ? (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>Wacht deze gym al op steun?</Text>
            {nearby.map((r) => (
              <View key={r.id} style={styles.card}>
                <Text style={styles.cardName}>{r.name}</Text>
                <Text style={styles.cardMeta}>
                  {[r.city, formatDistance(r.distance_m)].filter(Boolean).join(' · ')} · steun {r.supporters} van{' '}
                  {r.needed}
                </Text>
                {r.supported_by_me ? (
                  <Text style={styles.cardMeta}>Jij steunt deze aanvraag al.</Text>
                ) : (
                  <Button title="Ik train hier ook" onPress={() => onSupport(r)} disabled={busy} fullWidth />
                )}
              </View>
            ))}
            <Text style={styles.hint}>Staat jouw gym er niet tussen? Vul hieronder de gegevens in.</Text>
          </View>
        ) : null}

        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="Naam van de gym"
          placeholderTextColor={colors.textMuted}
          maxLength={80}
        />
        <TextInput
          style={styles.input}
          value={city}
          onChangeText={setCity}
          placeholder="Plaats"
          placeholderTextColor={colors.textMuted}
          maxLength={60}
        />
        {!hasHome ? (
          <View style={styles.switchRow}>
            <Text style={styles.switchText}>Dit is mijn home gym zodra hij live gaat</Text>
            <Switch value={asHome} onValueChange={setAsHome} />
          </View>
        ) : null}
        <Button title="Aanvragen" onPress={onSubmit} busy={busy} fullWidth />
        <Button title="Terug" variant="ghost" onPress={() => router.back()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 8, gap: 2 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 14, color: colors.textMuted },
  mapBox: { height: 260, marginHorizontal: 16, borderRadius: radius.medium, overflow: 'hidden' },
  attribution: {
    position: 'absolute',
    top: 6,
    left: 8,
    fontSize: 11,
    color: '#333333',
    backgroundColor: 'rgba(255,255,255,0.75)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  form: { padding: 16, gap: 12 },
  block: { gap: 8 },
  blockTitle: { color: colors.text, fontWeight: '700', fontSize: 16 },
  hint: { color: colors.textMuted, fontSize: 13 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 6,
  },
  cardName: { color: colors.text, fontSize: 16, fontWeight: '700' },
  cardMeta: { color: colors.textMuted, fontSize: 13 },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.medium,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 16,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchText: { flex: 1, color: colors.text, fontSize: 15 },
});
