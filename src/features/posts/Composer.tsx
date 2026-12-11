import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { myClan } from '@/features/clans/api';
import { friendlyError, useProfile } from '@/features/profile/ProfileProvider';
import { colors, radius } from '@/theme';

import {
  VISIBILITY_LABEL,
  createPost,
  pickPostPhoto,
  removePostImage,
  takePostPhoto,
  uploadPostImage,
  type Visibility,
} from './api';

const LEVELS: Visibility[] = ['clan', 'gym', 'public'];

// "Wat wil je delen?": tekst, eventueel een foto, en wie het mag zien.
export function Composer({ onPosted }: { onPosted: () => void }) {
  const { profile } = useProfile();
  const [text, setText] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<Visibility>('clan');
  const [hasClan, setHasClan] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    myClan()
      .then((c) => {
        setHasClan(!!c);
        if (!c) setVisibility('gym'); // zonder clan kun je niet voor je clan posten
      })
      .catch(() => {});
  }, []);

  async function choosePhoto(action: () => Promise<string | null>) {
    try {
      const uri = await action();
      if (uri) setPhotoUri(uri);
    } catch (e) {
      Alert.alert('Foto kiezen mislukt', friendlyError(e));
    }
  }

  function onPhoto() {
    Alert.alert('Foto toevoegen', undefined, [
      { text: 'Kies uit galerij', onPress: () => choosePhoto(pickPostPhoto) },
      { text: 'Maak een foto', onPress: () => choosePhoto(takePostPhoto) },
      { text: 'Annuleren', style: 'cancel' },
    ]);
  }

  async function onPost() {
    if (!profile) return;
    if (!text.trim() && !photoUri) {
      Alert.alert('Niets om te plaatsen', 'Schrijf iets of kies een foto.');
      return;
    }
    setBusy(true);
    let path: string | null = null;
    try {
      if (photoUri) path = await uploadPostImage(profile.id, photoUri);
      await createPost(text, path, visibility);
      setText('');
      setPhotoUri(null);
      onPosted();
    } catch (e) {
      // Foto is al geüpload maar het bericht mislukte: ruim de foto weer op.
      if (path) await removePostImage(path).catch(() => {});
      Alert.alert('Plaatsen mislukt', friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        placeholder="Wat wil je delen?"
        placeholderTextColor={colors.textMuted}
        multiline
        maxLength={2000}
        editable={!busy}
      />
      {photoUri ? (
        <View>
          <Image source={{ uri: photoUri }} style={styles.preview} resizeMode="cover" />
          <Pressable style={styles.remove} onPress={() => setPhotoUri(null)} hitSlop={8}>
            <Ionicons name="close-circle" size={26} color="#FFFFFF" />
          </Pressable>
        </View>
      ) : null}

      <View style={styles.levels}>
        {LEVELS.map((level) => {
          const disabled = level === 'clan' && !hasClan;
          const active = visibility === level;
          return (
            <Pressable
              key={level}
              disabled={disabled || busy}
              onPress={() => setVisibility(level)}
              style={[styles.chip, active && styles.chipActive, disabled && styles.chipDisabled]}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{VISIBILITY_LABEL[level]}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.actions}>
        <Pressable style={styles.photoButton} onPress={onPhoto} disabled={busy}>
          <Ionicons name="image-outline" size={22} color={colors.accent} />
          <Text style={styles.photoText}>Foto</Text>
        </Pressable>
        <Button title="Plaatsen" onPress={onPost} busy={busy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.medium,
    padding: 14,
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  input: { color: colors.text, fontSize: 16, minHeight: 64, textAlignVertical: 'top' },
  preview: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.small },
  remove: { position: 'absolute', top: 6, right: 6 },
  levels: { flexDirection: 'row', gap: 8 },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipDisabled: { opacity: 0.4 },
  chipText: { color: colors.textMuted, fontSize: 13 },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  photoButton: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  photoText: { color: colors.accent, fontSize: 15, fontWeight: '600' },
});
