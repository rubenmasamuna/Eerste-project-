import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase';

const PICK_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true, // je kunt bijsnijden
  aspect: [1, 1], // vierkant
  quality: 1,
};

/** Kies een foto uit de galerij. Geeft het adres van de foto terug, of null bij annuleren. */
export async function pickFromLibrary(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync(PICK_OPTIONS);
  if (result.canceled) return null;
  return result.assets[0]?.uri ?? null;
}

/** Maak een foto met de camera. Vraagt eerst toestemming. */
export async function takeWithCamera(): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error(
      'Geen toegang tot de camera. Je kunt dit aanzetten in de instellingen van je telefoon.',
    );
  }
  const result = await ImagePicker.launchCameraAsync(PICK_OPTIONS);
  if (result.canceled) return null;
  return result.assets[0]?.uri ?? null;
}

/** Verkleint de foto tot 512x512 (JPEG) en uploadt hem naar je eigen map. Geeft het openbare adres terug. */
export async function uploadAvatar(userId: string, localUri: string): Promise<string> {
  const image = await ImageManipulator.manipulate(localUri)
    .resize({ width: 512, height: 512 })
    .renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });

  const response = await fetch(saved.uri);
  const bytes = await response.arrayBuffer();

  const random = Math.random().toString(36).slice(2, 10);
  const path = `${userId}/${Date.now()}-${random}.jpg`;

  const { error } = await supabase.storage.from('avatars').upload(path, bytes, {
    contentType: 'image/jpeg',
  });
  if (error) throw error;

  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
}

/** Ruimt een oude eigen profielfoto op in de opslag. Mislukt dit, dan is dat niet erg. */
export async function removeOldAvatar(
  userId: string,
  oldUrl: string | null | undefined,
): Promise<void> {
  if (!oldUrl) return;
  const marker = '/storage/v1/object/public/avatars/';
  const index = oldUrl.indexOf(marker);
  if (index === -1) return; // bijvoorbeeld een Google-foto: niet van ons
  const path = decodeURIComponent(oldUrl.slice(index + marker.length));
  if (!path.startsWith(`${userId}/`)) return;
  await supabase.storage.from('avatars').remove([path]);
}
