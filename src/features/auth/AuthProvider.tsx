import type { Session } from '@supabase/supabase-js';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { supabase } from '@/lib/supabase';

// Nodig voor inloggen in de browser (vooral op web).
WebBrowser.maybeCompleteAuthSession();

type AuthContextValue = {
  session: Session | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Kijk of er al een opgeslagen login is.
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    // Luister naar in- en uitloggen.
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    // Het adres waar Google/Supabase naar terugkeert na het inloggen.
    // Expo Go kan alleen exp://-adressen openen. Een eigen build gebruikt gymwars://.
    const inExpoGo =
      Constants.executionEnvironment === ExecutionEnvironment.StoreClient || !!Constants.expoGoConfig;
    // In Expo Go bouwen we het adres zelf op: exp://<computer-adres>:<poort>/--/auth/callback
    const hostUri = Constants.expoConfig?.hostUri;
    const redirectTo =
      inExpoGo && hostUri
        ? `exp://${hostUri}/--/auth/callback`
        : Linking.createURL('auth/callback');
    console.log('[auth] omgeving =', Constants.executionEnvironment, '| inExpoGo =', inExpoGo);
    console.log('[auth] redirectTo =', redirectTo);

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error) throw error;
    if (!data?.url) throw new Error('Geen inlog-adres ontvangen van Supabase.');

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    console.log('[auth] browser-resultaat =', result.type, 'url' in result ? result.url : '');
    if (result.type !== 'success') return; // geannuleerd door de gebruiker

    const code = new URL(result.url).searchParams.get('code');
    if (!code) throw new Error('Inloggen mislukt: geen code ontvangen.');
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) throw exchangeError;
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const value = useMemo(
    () => ({ session, loading, signInWithGoogle, signOut }),
    [session, loading, signInWithGoogle, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth moet binnen AuthProvider gebruikt worden.');
  return ctx;
}
