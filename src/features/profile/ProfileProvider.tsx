import { AppState } from 'react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useAuth } from '@/features/auth/AuthProvider';
import type { Gym } from '@/features/gyms/api';
import { supabase } from '@/lib/supabase';

// Welke velden we ophalen, inclusief de gegevens van je home gym.
const PROFILE_SELECT =
  'id, full_name, username, avatar_url, date_of_birth, weight_kg, weight_public, gender, consent_at, onboarded_at, home_gym_id, home_gym:gyms!home_gym_id(id, name, city, street)';

export type Gender = 'male' | 'female' | 'undisclosed';

export type Profile = {
  id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  date_of_birth: string | null;
  weight_kg: number | null;
  weight_public: boolean;
  gender: Gender | null;
  consent_at: string | null;
  onboarded_at: string | null;
  home_gym_id: string | null;
  home_gym: Gym | null;
};

/** Een gym-aanvraag waar de gebruiker op wacht (en die hij als home gym wil). */
export type WaitingGym = {
  request_id: string;
  request_name: string;
  request_city: string | null;
  supporters: number;
  needed: number;
  expires_at: string;
};

/** Zet een rij uit de database om naar een Profile. Het home gym komt als 1 gym (of als lijst met 1 gym) binnen. */
function toProfile(row: unknown): Profile {
  const r = row as Omit<Profile, 'home_gym'> & { home_gym: Gym | Gym[] | null };
  const gym = Array.isArray(r.home_gym) ? (r.home_gym[0] ?? null) : r.home_gym;
  return { ...r, home_gym: gym ?? null };
}

/** Velden die de gebruiker zelf mag aanpassen. */
export type ProfilePatch = Partial<
  Pick<
    Profile,
    | 'username'
    | 'avatar_url'
    | 'date_of_birth'
    | 'weight_kg'
    | 'weight_public'
    | 'gender'
    | 'consent_at'
    | 'onboarded_at'
    | 'home_gym_id'
  >
>;

type ProfileContextValue = {
  profile: Profile | null;
  waiting: WaitingGym | null;
  loading: boolean;
  refresh: () => Promise<void>;
  updateProfile: (patch: ProfilePatch) => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [waiting, setWaiting] = useState<WaitingGym | null>(null);
  // Voor welke gebruiker is het profiel al opgehaald? Zolang dat niet de huidige gebruiker is,
  // zijn we "aan het laden". Zo is er geen moment waarop de app denkt dat het profiel leeg is.
  const [fetchedFor, setFetchedFor] = useState<string | null>(null);
  const latestUserId = useRef<string | null>(null);
  latestUserId.current = userId;
  const loading = !!userId && fetchedFor !== userId;

  const refresh = useCallback(async () => {
    if (!userId) {
      setProfile(null);
      setFetchedFor(null);
      return;
    }
    // RLS zorgt dat je hier alleen je eigen rij terugkrijgt.
    const [{ data, error }, waitingRes] = await Promise.all([
      supabase.from('profiles').select(PROFILE_SELECT).eq('id', userId).maybeSingle(),
      supabase.rpc('my_waiting_gym'),
    ]);
    if (latestUserId.current !== userId) return; // intussen is iemand anders ingelogd
    if (error) console.warn('Profiel laden mislukt:', error.message);
    if (waitingRes.error) console.warn('Wachtende gym laden mislukt:', waitingRes.error.message);
    const w = (waitingRes.data ?? []) as WaitingGym[];
    setWaiting(w[0] ?? null);
    setProfile(data ? toProfile(data) : null);
    setFetchedFor(userId);
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Als je terugkomt in de app, kijken we of je aanvraag intussen live is gegaan.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const updateProfile = useCallback(
    async (patch: ProfilePatch) => {
      if (!userId) throw new Error('Je bent niet ingelogd.');
      const { data, error } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', userId)
        .select(PROFILE_SELECT)
        .single();
      if (error) throw error;
      setProfile(toProfile(data));
    },
    [userId],
  );

  const value = useMemo(
    () => ({ profile, waiting, loading, refresh, updateProfile }),
    [profile, waiting, loading, refresh, updateProfile],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile moet binnen ProfileProvider gebruikt worden.');
  return ctx;
}

/** Zet fouten van Supabase om naar een leesbare melding. */
export function friendlyError(e: unknown): string {
  const err = e as { code?: string; message?: string } | null;
  if (err?.code === '23505') return 'Deze gebruikersnaam is al bezet. Kies een andere.';
  return err?.message ?? 'Er ging iets mis. Probeer het opnieuw.';
}
