import { supabase } from '@/lib/supabase';

export type NearbyRequest = {
  id: string;
  name: string;
  city: string | null;
  lat: number;
  lon: number;
  supporters: number;
  needed: number;
  supported_by_me: boolean;
  distance_m: number;
};

export type RequestResult = {
  result: 'created' | 'supported' | 'approved';
  request_id: string;
  gym_id?: string;
  supporters: number;
  needed: number;
};

export type MyRequest = {
  request_id: string;
  request_name: string;
  request_city: string | null;
  status: 'pending' | 'approved' | 'expired' | 'cancelled' | 'rejected';
  supporters: number;
  needed: number;
  expires_at: string;
  is_requester: boolean;
  wants_as_home: boolean;
};

/** Aanvragen in de buurt van een punt (alleen aanvragen die nog wachten op steun). */
export async function nearbyRequests(lat: number, lon: number, radiusM = 3000): Promise<NearbyRequest[]> {
  const { data, error } = await supabase.rpc('gym_requests_nearby', {
    p_lat: lat,
    p_lon: lon,
    p_radius_m: radiusM,
  });
  if (error) throw error;
  return (data ?? []) as NearbyRequest[];
}

export async function createRequest(
  name: string,
  city: string,
  lat: number,
  lon: number,
  asHome: boolean,
): Promise<RequestResult> {
  const { data, error } = await supabase.rpc('create_gym_request', {
    p_name: name,
    p_city: city,
    p_lat: lat,
    p_lon: lon,
    p_as_home: asHome,
  });
  if (error) throw error;
  return data as RequestResult;
}

export async function supportRequest(requestId: string, asHome: boolean): Promise<RequestResult> {
  const { data, error } = await supabase.rpc('support_gym_request', {
    p_request_id: requestId,
    p_as_home: asHome,
  });
  if (error) throw error;
  return data as RequestResult;
}

export async function myRequests(): Promise<MyRequest[]> {
  const { data, error } = await supabase.rpc('my_gym_requests');
  if (error) throw error;
  return (data ?? []) as MyRequest[];
}

export async function cancelRequest(requestId: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_gym_request', { p_request_id: requestId });
  if (error) throw error;
}
