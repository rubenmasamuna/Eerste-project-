import * as Location from 'expo-location';

import { supabase } from '@/lib/supabase';

export type CheckInResult =
  | { result: 'ok'; points: number; distance_m: number; total_points: number; total_checkins: number }
  | { result: 'too_far'; distance_m: number | null; radius_m: number }
  | { result: 'already' };

export type CheckinStats = {
  total_checkins: number;
  total_points: number;
  checked_in_today: boolean;
};

/**
 * Vraagt EENMALIG je locatie en checkt in bij je home gym.
 * De database rekent de afstand uit. Je locatie wordt niet bewaard.
 */
export async function checkIn(): Promise<CheckInResult> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Geen toegang tot je locatie. Zet locatie aan in de instellingen van je telefoon om in te checken.');
  }
  const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  const { data, error } = await supabase.rpc('check_in', {
    p_lat: position.coords.latitude,
    p_lon: position.coords.longitude,
    p_accuracy_m: position.coords.accuracy ?? null,
    p_mocked: position.mocked ?? false,
  });
  if (error) throw error;
  return data as CheckInResult;
}

export async function myCheckinStats(): Promise<CheckinStats> {
  const { data, error } = await supabase.rpc('my_checkin_stats');
  if (error) throw error;
  const row = (data as CheckinStats[] | null)?.[0];
  return row ?? { total_checkins: 0, total_points: 0, checked_in_today: false };
}
