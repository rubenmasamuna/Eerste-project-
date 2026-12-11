import {
  Camera,
  GeoJSONSource,
  Layer,
  Map as MapLibreMap,
  type CameraRef,
  type GeoJSONSourceRef,
} from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { colors, radius } from '@/theme';

import { fetchAllGyms, formatAddress, type Gym, type MapGym } from './api';
import { MAP_STYLE_URL, NETHERLANDS_CENTER, NETHERLANDS_ZOOM } from './mapStyle';

type Props = {
  /** Het home gym van de gebruiker: wordt gemarkeerd en de kaart opent daar. */
  homeGymId?: string | null;
  /** Als je dit meegeeft, verschijnt bij een gekozen gym de knop "Kies deze gym". */
  onChoose?: (gym: Gym) => void;
  disabled?: boolean;
};

// Kaart met alle gyms. Dichtbij elkaar liggende gyms worden samengevoegd tot een cirkel met een aantal.
export function GymMap({ homeGymId, onChoose, disabled }: Props) {
  const [gyms, setGyms] = useState<MapGym[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<MapGym | null>(null);
  const [attempt, setAttempt] = useState(0);

  const cameraRef = useRef<CameraRef>(null);
  const sourceRef = useRef<GeoJSONSourceRef>(null);
  const centeredOnHome = useRef(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchAllGyms()
      .then((result) => {
        if (!cancelled) setGyms(result);
      })
      .catch((e) => {
        if (!cancelled) setError((e as { message?: string })?.message ?? 'Gyms laden mislukt.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const homeGym = useMemo(() => gyms.find((g) => g.id === homeGymId) ?? null, [gyms, homeGymId]);

  // Open de kaart bij je home gym (eenmalig, zodra de gyms geladen zijn).
  useEffect(() => {
    if (!homeGym || centeredOnHome.current) return;
    centeredOnHome.current = true;
    cameraRef.current?.easeTo({ center: [homeGym.lon, homeGym.lat], zoom: 12, duration: 800 });
  }, [homeGym]);

  const allGyms = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: gyms.map((g) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [g.lon, g.lat] },
        properties: { id: g.id, name: g.name, city: g.city, street: g.street },
      })),
    }),
    [gyms],
  );

  const homeOnly = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: homeGym
        ? [
            {
              type: 'Feature',
              geometry: { type: 'Point', coordinates: [homeGym.lon, homeGym.lat] },
              properties: {},
            },
          ]
        : [],
    }),
    [homeGym],
  );

  async function onSourcePress(feature: GeoJSON.Feature | undefined) {
    if (!feature || feature.geometry.type !== 'Point') return;
    const [lon, lat] = feature.geometry.coordinates as [number, number];
    const props = (feature.properties ?? {}) as Record<string, unknown>;

    if (props.cluster) {
      // Tik op een cirkel: zoom in tot de gyms uit elkaar vallen.
      const zoom = await sourceRef.current?.getClusterExpansionZoom(Number(props.cluster_id));
      cameraRef.current?.easeTo({ center: [lon, lat], zoom: (zoom ?? 10) + 0.5, duration: 500 });
      return;
    }
    const gym = gyms.find((g) => g.id === props.id);
    if (gym) setSelected(gym);
  }

  const isHome = selected && selected.id === homeGymId;

  return (
    <View style={styles.container}>
      <MapLibreMap
        style={StyleSheet.absoluteFill}
        mapStyle={MAP_STYLE_URL}
        onPress={() => setSelected(null)}>
        <Camera
          ref={cameraRef}
          initialViewState={{ center: NETHERLANDS_CENTER, zoom: NETHERLANDS_ZOOM }}
          minZoom={4}
          maxZoom={18}
        />

        <GeoJSONSource
          id="gyms"
          ref={sourceRef}
          data={allGyms}
          cluster
          clusterRadius={45}
          clusterMaxZoom={13}
          onPress={(e) => onSourcePress(e.nativeEvent.features[0])}>
          <Layer
            type="circle"
            id="gym-clusters"
            filter={['has', 'point_count']}
            style={{
              circleColor: colors.accent,
              circleOpacity: 0.9,
              circleRadius: ['step', ['get', 'point_count'], 16, 10, 20, 50, 26],
            }}
          />
          <Layer
            type="symbol"
            id="gym-cluster-count"
            filter={['has', 'point_count']}
            style={{
              textField: ['get', 'point_count_abbreviated'],
              textFont: ['Noto Sans Regular'],
              textSize: 13,
              textColor: '#FFFFFF',
              textAllowOverlap: true,
            }}
          />
          <Layer
            type="circle"
            id="gym-points"
            filter={['!', ['has', 'point_count']]}
            style={{
              circleColor: '#FFFFFF',
              circleRadius: 7,
              circleStrokeColor: colors.accent,
              circleStrokeWidth: 3,
            }}
          />
        </GeoJSONSource>

        <GeoJSONSource id="home-gym" data={homeOnly}>
          <Layer
            type="circle"
            id="home-gym-point"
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

      {loading ? (
        <View style={styles.overlay} pointerEvents="none">
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Button title="Opnieuw proberen" variant="secondary" onPress={() => setAttempt((n) => n + 1)} />
        </View>
      ) : null}

      {selected ? (
        <View style={styles.card}>
          <Pressable style={styles.close} onPress={() => setSelected(null)} hitSlop={12}>
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
          {isHome ? <Text style={styles.badge}>Jouw home gym</Text> : null}
          <Text style={styles.name}>{selected.name}</Text>
          {formatAddress(selected) ? <Text style={styles.address}>{formatAddress(selected)}</Text> : null}
          {onChoose ? (
            <Button
              title="Kies deze gym"
              disabled={disabled}
              fullWidth
              onPress={() =>
                onChoose({ id: selected.id, name: selected.name, city: selected.city, street: selected.street })
              }
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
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
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  errorBox: {
    position: 'absolute',
    top: 40,
    left: 16,
    right: 16,
    backgroundColor: colors.surface,
    borderRadius: radius.medium,
    padding: 16,
    gap: 12,
  },
  errorText: { color: colors.danger },
  card: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    backgroundColor: colors.surface,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 6,
  },
  close: { position: 'absolute', top: 10, right: 12, zIndex: 1 },
  closeText: { color: colors.textMuted, fontSize: 18 },
  badge: { color: colors.accent, fontWeight: '700', fontSize: 12 },
  name: { color: colors.text, fontSize: 18, fontWeight: '700', paddingRight: 24 },
  address: { color: colors.textMuted, fontSize: 14, marginBottom: 8 },
});
