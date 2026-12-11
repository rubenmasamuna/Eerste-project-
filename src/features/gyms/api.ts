import * as Location from 'expo-location';

import { supabase } from '@/lib/supabase';

export type Gym = {
  id: string;
  name: string;
  city: string | null;
  street: string | null;
};

export type NearbyGym = Gym & { distance_m: number; lat: number; lon: number };

const GYM_COLUMNS = 'id, name, city, street';

/** Haalt tekens weg die de zoekopdracht van Supabase kunnen verstoren. */
function cleanQuery(query: string): string {
  return query.replace(/[,()%*\\_]/g, ' ').trim();
}

/** Zoek gyms op naam of plaats. Geeft maximaal 30 resultaten. */
export async function searchGyms(query: string): Promise<Gym[]> {
  const q = cleanQuery(query);
  if (q.length < 2) return [];
  const { data, error } = await supabase
    .from('gyms')
    .select(GYM_COLUMNS)
    .or(`name.ilike.%${q}%,city.ilike.%${q}%`)
    .order('name')
    .limit(30);
  if (error) throw error;
  return (data ?? []) as Gym[];
}

/**
 * Vraagt EENMALIG om je locatie en zoekt gyms in de buurt.
 * De locatie wordt alleen gebruikt voor deze zoekopdracht en niet opgeslagen.
 */
export async function findGymsNearMe(): Promise<NearbyGym[]> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) {
    throw new Error(
      'Geen toegang tot je locatie. Zoek op naam of plaats, of zet locatie aan in de instellingen van je telefoon.',
    );
  }
  const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const { data, error } = await supabase.rpc('gyms_nearby', {
    user_lat: position.coords.latitude,
    user_lon: position.coords.longitude,
    max_distance_m: 25000,
    max_results: 50,
  });
  if (error) throw error;
  return (data ?? []) as NearbyGym[];
}

export type MapGym = Gym & { lat: number; lon: number };

/** Haalt alle gyms met locatie op voor de kaart. Supabase geeft maximaal 1000 per keer, dus in delen. */
export async function fetchAllGyms(): Promise<MapGym[]> {
  const pageSize = 1000;
  const all: MapGym[] = [];
  for (let from = 0; from < 50000; from += pageSize) {
    const { data, error } = await supabase.rpc('gyms_all').range(from, from + pageSize - 1);
    if (error) throw error;
    const page = (data ?? []) as MapGym[];
    all.push(...page);
    if (page.length < pageSize) break;
  }
  return all;
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

/** Tekst onder de naam: straat en plaats, voor zover bekend. */
export function formatAddress(gym: Pick<Gym, 'city' | 'street'>): string {
  return [gym.street, gym.city].filter(Boolean).join(', ');
}
