import { supabase } from '@/lib/supabase';

export type ClanKind = 'mixed' | 'women' | 'men';

export const CLAN_KIND_LABEL: Record<ClanKind, string> = {
  mixed: 'Gemengd',
  women: 'Alleen vrouwen',
  men: 'Alleen mannen',
};

/** Past dit type clan bij jouw profiel? (Zelfde regel als in de database.) */
export function kindAllowedFor(kind: ClanKind, gender: string | null | undefined): boolean {
  if (kind === 'mixed') return true;
  if (kind === 'women') return gender === 'female';
  return gender === 'male';
}

export type ClanListItem = {
  id: string;
  name: string;
  kind: ClanKind;
  member_count: number;
  max_members: number;
  leader_username: string | null;
  has_request: boolean;
  has_invite: boolean;
};

export type MyClan = {
  id: string;
  name: string;
  kind: ClanKind;
  gym_id: string;
  gym_name: string;
  gym_city: string | null;
  member_count: number;
  max_members: number;
  is_leader: boolean;
  pending_requests: number;
  clan_points: number;
  clan_score: number;
};

export type ClanMember = {
  user_id: string;
  username: string | null;
  avatar_url: string | null;
  is_leader: boolean;
  joined_at: string;
  weight_kg: number | null;
};

export type MyJoinRequest = { request_id: string; clan_id: string; clan_name: string };

export type MyInvite = {
  request_id: string;
  clan_id: string;
  clan_name: string;
  clan_kind: ClanKind;
  member_count: number;
  invited_at: string;
};

export type OpenRequest = {
  request_id: string;
  user_id: string;
  username: string | null;
  avatar_url: string | null;
  kind: 'request' | 'invite';
  created_at: string;
};

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const clansInGym = (gymId: string) => rpc<ClanListItem[]>('clans_in_gym', { p_gym_id: gymId });

export async function myClan(): Promise<MyClan | null> {
  const rows = await rpc<MyClan[] | null>('my_clan');
  return rows?.[0] ?? null;
}

export const clanMembers = (clanId: string) => rpc<ClanMember[]>('clan_member_list', { p_clan_id: clanId });

export async function myJoinRequest(): Promise<MyJoinRequest | null> {
  const rows = await rpc<MyJoinRequest[] | null>('my_join_request');
  return rows?.[0] ?? null;
}

export const myInvites = () => rpc<MyInvite[]>('my_invites');
export const clanOpenRequests = (clanId: string) => rpc<OpenRequest[]>('clan_open_requests', { p_clan_id: clanId });

export const createClan = (name: string, kind: ClanKind) => rpc<string>('create_clan', { p_name: name, p_kind: kind });
export const requestJoinClan = (clanId: string) => rpc<string>('request_join_clan', { p_clan_id: clanId });
export const cancelJoinRequest = (requestId: string) => rpc<void>('cancel_join_request', { p_request_id: requestId });
export const decideJoinRequest = (requestId: string, accept: boolean) =>
  rpc<void>('decide_join_request', { p_request_id: requestId, p_accept: accept });
export const inviteToClan = (username: string) => rpc<string>('invite_to_clan', { p_username: username });
export const answerInvite = (requestId: string, accept: boolean) =>
  rpc<void>('answer_invite', { p_request_id: requestId, p_accept: accept });
export const leaveClan = (successorId?: string) =>
  rpc<void>('leave_clan', successorId ? { p_successor: successorId } : {});
