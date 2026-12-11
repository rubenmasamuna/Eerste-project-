import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AvatarPicker } from '@/components/AvatarPicker';
import { Button } from '@/components/Button';
import { useAuth } from '@/features/auth/AuthProvider';
import { formatAddress } from '@/features/gyms/api';
import { colors, radius } from '@/theme';

import { GenderPicker } from './GenderPicker';
import { removeOldAvatar, uploadAvatar } from './avatar';
import { friendlyError, useProfile, type Gender } from './ProfileProvider';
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
  const [gender, setGender] = useState<Gender | null>(profile?.gender ?? null);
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

    if (!gender) return setError('Kies een optie bij geslacht (je mag "zeg ik liever niet" kiezen).');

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
        gender,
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

        {!isOnboarding && profile?.home_gym ? (
          <View style={styles.field}>
            <Text style={styles.label}>Home gym</Text>
            <Text style={styles.value}>{profile.home_gym.name}</Text>
            {formatAddress(profile.home_gym) ? (
              <Text style={styles.hint}>{formatAddress(profile.home_gym)}</Text>
            ) : null}
            <Text style={styles.hint}>Wisselen van home gym kan nu nog niet.</Text>
          </View>
        ) : null}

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
            placeholderTextColor={colors.textMuted}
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
            placeholderTextColor={colors.textMuted}
            />
            <Text style={styles.hint}>
              Minimaal 16 jaar. Alleen jij ziet dit, en je kunt het later niet meer wijzigen.
            </Text>
          </View>
        ) : null}

        <GenderPicker value={gender} onChange={setGender} disabled={busy} />

        <View style={styles.field}>
          <Text style={styles.label}>Lichaamsgewicht in kg (niet verplicht)</Text>
          <TextInput
            style={styles.input}
            value={weight}
            onChangeText={setWeight}
            keyboardType="decimal-pad"
            placeholder="bijvoorbeeld 82,5"
            editable={!busy}
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Gewicht openbaar maken</Text>
            <Text style={styles.hint}>
              Je clan ziet je gewicht altijd. Met deze optie aan kan iedereen het zien.
            </Text>
          </View>
          <Switch
            value={weightPublic}
            onValueChange={setWeightPublic}
            disabled={busy}
            trackColor={switchColors}
          />
        </View>

        {isOnboarding ? (
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Ik ga akkoord</Text>
              <Text style={styles.hint}>
                Met het opslaan van mijn gegevens (naam, foto, geboortedatum, geslacht en gewicht) zoals
                beschreven in de privacyverklaring. De verklaring volgt binnenkort.
              </Text>
            </View>
            <Switch
              value={consent}
              onValueChange={setConsent}
              disabled={busy}
              trackColor={switchColors}
            />
          </View>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button
          title={isOnboarding ? 'Profiel opslaan' : 'Wijzigingen opslaan'}
          onPress={onSubmit}
          busy={busy}
          fullWidth
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 20 },
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: '600', color: colors.text },
  hint: { fontSize: 12, color: colors.textMuted },
  value: { fontSize: 16, color: colors.text },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    borderRadius: radius.small,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  error: { color: colors.danger },
});

const switchColors = { false: colors.border, true: colors.accent };
