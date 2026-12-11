import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase';

export type Visibility = 'clan' | 'gym' | 'public';

export const VISIBILITY_LABEL: Record<Visibility, string> = {
  clan: 'Mijn clan',
  gym: 'Mijn gym',
  public: 'Openbaar',
};

export type PostItem = {
  post_id: string;
  author_id: string;
  author_username: string | null;
  author_avatar_url: string | null;
  body: string;
  image_path: string | null;
  visibility: Visibility;
  created_at: string;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
};

export type CommentItem = {
  comment_id: string;
  author_id: string;
  author_username: string | null;
  author_avatar_url: string | null;
  body: string;
  created_at: string;
  can_delete: boolean;
};

export type PublicProfile = {
  id: string;
  username: string | null;
  avatar_url: string | null;
  gym_name: string | null;
  gym_city: string | null;
  clan_name: string | null;
  weight_kg: number | null;
  total_points: number;
  total_checkins: number;
};

export const PAGE_SIZE = 20;

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const profilePosts = (userId: string, before?: string) =>
  rpc<PostItem[]>('profile_posts', { p_user_id: userId, p_limit: PAGE_SIZE, p_before: before ?? null });

export const timelinePosts = (before?: string) =>
  rpc<PostItem[]>('timeline_posts', { p_limit: PAGE_SIZE, p_before: before ?? null });

export async function publicProfile(userId: string): Promise<PublicProfile | null> {
  const rows = await rpc<PublicProfile[] | null>('public_profile', { p_user_id: userId });
  return rows?.[0] ?? null;
}

export const createPost = (body: string, imagePath: string | null, visibility: Visibility) =>
  rpc<string>('create_post', { p_body: body, p_image_path: imagePath, p_visibility: visibility });

/** Verwijdert het bericht en daarna de bijbehorende foto uit de opslag. */
export async function deletePost(postId: string): Promise<void> {
  const path = await rpc<string | null>('delete_post', { p_post_id: postId });
  if (path) await supabase.storage.from('post-images').remove([path]);
}

export const toggleLike = (postId: string) =>
  rpc<{ liked: boolean; like_count: number }>('toggle_like', { p_post_id: postId });

export const postComments = (postId: string) => rpc<CommentItem[]>('post_comment_list', { p_post_id: postId });
export const addComment = (postId: string, body: string) => rpc<string>('add_comment', { p_post_id: postId, p_body: body });
export const deleteComment = (commentId: string) => rpc<void>('delete_comment', { p_comment_id: commentId });

/** Geeft tijdelijke (1 uur) adressen voor privé foto's terug, per pad. */
export async function signedImageUrls(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await supabase.storage.from('post-images').createSignedUrls(paths, 3600);
  if (error) throw error;
  const result: Record<string, string> = {};
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) result[item.path] = item.signedUrl;
  }
  return result;
}

const PICK_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: false,
  quality: 1,
};

/** Kies een foto uit de galerij. Geeft het lokale adres terug, of null bij annuleren. */
export async function pickPostPhoto(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync(PICK_OPTIONS);
  return result.canceled ? null : (result.assets[0]?.uri ?? null);
}

/** Maak een foto met de camera. */
export async function takePostPhoto(): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Geen toegang tot de camera. Je kunt dit aanzetten in de instellingen van je telefoon.');
  }
  const result = await ImagePicker.launchCameraAsync(PICK_OPTIONS);
  return result.canceled ? null : (result.assets[0]?.uri ?? null);
}

/** Verkleint de foto (maximaal 1280 breed, JPEG) en uploadt hem naar je eigen map. Geeft het pad terug. */
export async function uploadPostImage(userId: string, localUri: string): Promise<string> {
  const image = await ImageManipulator.manipulate(localUri).resize({ width: 1280 }).renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  const bytes = await (await fetch(saved.uri)).arrayBuffer();
  const random = Math.random().toString(36).slice(2, 10);
  const path = `${userId}/${Date.now()}-${random}.jpg`;
  const { error } = await supabase.storage.from('post-images').upload(path, bytes, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}

export async function removePostImage(path: string): Promise<void> {
  await supabase.storage.from('post-images').remove([path]);
}
