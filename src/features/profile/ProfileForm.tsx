import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AvatarPicker } from '@/components/AvatarPicker';
import { useAuth } from '@/features/auth/AuthProvider';

import { removeOldAvatar, uploadAvatar } from './avatar';
import { friendlyError, useProfile } from './ProfileProvider';
import {
  checkBirthDate,
  formatBirthDateInput,
  parseWeight,
  validateUsername,
} from './validation';

type Props = {
  /** onboarding = eerste keer invullen, edit = later aanpassen */
  mode: 'onboarding' | 'edit';
  onDone?: () => void;
};

export function ProfileForm({ mode, onDone }: Props) {
  const { session, signOut } = useAuth();
  const { profile, updateProfile } = useProfile();
  const isOnboarding = mode === 'onboarding';

  const [username, setUsername] = useState(profile?.username ?? '');
  const [birthDate, setBirthDate] = useState('');
  const [weight, setWeight] = useState(profile?.weight_kg != null ? String(profile.weight_kg) : '');
  const [weightPublic, setWeightPublic] = useState(profile?.weight_public ?? false);
  const [consent, setConsent] = useState(false);
  // Bij onboarding moet de gebruiker zelf een foto kiezen; bij bewerken laten we de huidige zien.
  const [photoUri, setPhotoUri] = useState<string | null>(isOnboarding ? null : (profile?.avatar_url ?? null));
  const [photoChanged, setPhotoChanged] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit() {
    setError(null);
    const userId = session?.user.id;
    if (!userId || !profile) {
      setError('Je profiel is nog niet geladen. Probeer het zo opnieuw.');
      return;
    }

    const usernameError = validateUsername(username);
    if (usernameError) return setError(usernameError);

    const weightResult = parseWeight(weight);
    if (!weightResult.ok) return setError(weightResult.message);

    let birthIso: string | null = null;
    if (isOnboarding) {
      const birth = checkBirthDate(birthDate);
      if (!birth.ok) {
        if (birth.tooYoung) {
          Alert.alert('Helaas', `${birth.message} Je wordt nu uitgelogd.`, [
            { text: 'Oké', onPress: () => signOut().catch(() => {}) },
          ]);
          return;
        }
        return setError(birth.message);
      }
      birthIso = birth.iso;
      if (!photoUri) return setError('Kies een profielfoto uit je galerij of maak er een met de camera.');
      if (!consent) return setError('Je moet akkoord gaan om verder te kunnen.');
    }

    setBusy(true);
    let uploadedUrl: string | null = null;
    try {
      if (photoChanged && photoUri) {
        uploadedUrl = await uploadAvatar(userId, photoUri);
      }

      const now = new Date().toISOString();
      await updateProfile({
        username: username.trim(),
        weight_kg: weightResult.kg,
        weight_public: weightPublic,
        ...(uploadedUrl ? { avatar_url: uploadedUrl } : {}),
        ...(isOnboarding
          ? { date_of_birth: birthIso, consent_at: now, onboarded_at: now }
          : {}),
      });

      // Bij een nieuwe foto: de oude (eigen) foto opruimen.
      if (uploadedUrl && !isOnboarding) await removeOldAvatar(userId, profile.avatar_url);
      onDone?.();
    } catch (e) {
      // De foto is al geüpload maar het opslaan mislukte: ruim de foto weer op.
      if (uploadedUrl) await removeOldAvatar(userId, uploadedUrl).catch(() => {});
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <AvatarPicker
          uri={photoUri}
          disabled={busy}
          onChange={(uri) => {
            setPhotoUri(uri);
            setPhotoChanged(true);
          }}
        />

        <View style={styles.field}>
          <Text style={styles.label}>Gebruikersnaam</Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={20}
            placeholder="bijvoorbeeld iron_ruben"
            editable={!busy}
          />
          <Text style={styles.hint}>3 tot 20 tekens: letters, cijfers en _</Text>
        </View>

        {isOnboarding ? (
          <View style={styles.field}>
            <Text style={styles.label}>Geboortedatum</Text>
            <TextInput
              style={styles.input}
              value={birthDate}
              onChangeText={(t) => setBirthDate(formatBirthDateInput(t))}
              keyboardType="number-pad"
              placeholder="DD-MM-JJJJ"
              maxLength={10}
              editable={!busy}
            />
            <Text style={styles.hint}>
              Minimaal 16 jaar. Alleen jij ziet dit, en je kunt het later niet meer wijzigen.
            </Text>
          </View>
        ) : null}

        <View style={styles.field}>
          <Text style={styles.label}>Lichaamsgewicht in kg (niet verplicht)</Text>
          <TextInput
            style={styles.input}
            value={weight}
            onChangeText={setWeight}
            keyboardType="decimal-pad"
            placeholder="bijvoorbeeld 82,5"
            editable={!busy}
          />
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Gewicht openbaar maken</Text>
            <Text style={styles.hint}>
              Je clan ziet je gewicht altijd. Met deze optie aan kan iedereen het zien.
            </Text>
          </View>
          <Switch value={weightPublic} onValueChange={setWeightPublic} disabled={busy} />
        </View>

        {isOnboarding ? (
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Ik ga akkoord</Text>
              <Text style={styles.hint}>
                Met het opslaan van mijn gegevens (naam, foto, geboortedatum en gewicht) zoals
                beschreven in de privacyverklaring. De verklaring volgt binnenkort.
              </Text>
            </View>
            <Switch value={consent} onValueChange={setConsent} disabled={busy} />
          </View>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable style={[styles.submit, busy && styles.disabled]} onPress={onSubmit} disabled={busy}>
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitText}>{isOnboarding ? 'Profiel opslaan' : 'Wijzigingen opslaan'}</Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 20 },
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: '600' },
  hint: { fontSize: 12, color: '#666' },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  error: { color: '#c62828' },
  submit: { backgroundColor: '#1a73e8', paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.6 },
});
