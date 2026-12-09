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
import { supabase } from '@/lib/supabase';

export type Profile = {
  id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  date_of_birth: string | null;
  weight_kg: number | null;
  weight_public: boolean;
  consent_at: string | null;
  onboarded_at: string | null;
};

/** Velden die de gebruiker zelf mag aanpassen. */
export type ProfilePatch = Partial<
  Pick<
    Profile,
    | 'username'
    | 'avatar_url'
    | 'date_of_birth'
    | 'weight_kg'
    | 'weight_public'
    | 'consent_at'
    | 'onboarded_at'
  >
>;

type ProfileContextValue = {
  profile: Profile | null;
  loading: boolean;
  refresh: () => Promise<void>;
  updateProfile: (patch: ProfilePatch) => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [profile, setProfile] = useState<Profile | null>(null);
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
    const { data, error } = await supabase
      .from('profiles')
      .select(
        'id, full_name, username, avatar_url, date_of_birth, weight_kg, weight_public, consent_at, onboarded_at',
      )
      .eq('id', userId)
      .maybeSingle();
    if (latestUserId.current !== userId) return; // intussen is iemand anders ingelogd
    if (error) console.warn('Profiel laden mislukt:', error.message);
    setProfile((data as Profile | null) ?? null);
    setFetchedFor(userId);
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const updateProfile = useCallback(
    async (patch: ProfilePatch) => {
      if (!userId) throw new Error('Je bent niet ingelogd.');
      const { data, error } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', userId)
        .select(
          'id, full_name, username, avatar_url, date_of_birth, weight_kg, weight_public, consent_at, onboarded_at',
        )
        .single();
      if (error) throw error;
      setProfile(data as Profile);
    },
    [userId],
  );

  const value = useMemo(
    () => ({ profile, loading, refresh, updateProfile }),
    [profile, loading, refresh, updateProfile],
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
