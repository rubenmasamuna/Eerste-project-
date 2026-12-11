import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { friendlyError } from '@/features/profile/ProfileProvider';
import { timeAgo } from '@/lib/timeAgo';
import { colors, radius } from '@/theme';

import {
  VISIBILITY_LABEL,
  addComment,
  deleteComment,
  deletePost,
  postComments,
  toggleLike,
  type CommentItem,
  type PostItem,
} from './api';

type Props = {
  post: PostItem;
  imageUrl?: string;
  meId: string;
  onDeleted: (postId: string) => void;
};

export function openProfile(userId: string, meId: string) {
  if (userId === meId) {
    router.navigate('/profile');
  } else {
    router.push({ pathname: '/user/[id]', params: { id: userId } });
  }
}

function Avatar({ uri, size = 40 }: { uri: string | null; size?: number }) {
  const style = { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.border };
  return uri ? <Image source={{ uri }} style={style} /> : <View style={style} />;
}

// Een bericht met foto, like-knop en reacties.
export function PostCard({ post, imageUrl, meId, onDeleted }: Props) {
  const [liked, setLiked] = useState(post.liked_by_me);
  const [likeCount, setLikeCount] = useState(post.like_count);
  const [commentCount, setCommentCount] = useState(post.comment_count);
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<CommentItem[] | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const isMine = post.author_id === meId;

  async function onLike() {
    // Meteen tonen, daarna de echte stand van de database overnemen.
    const wasLiked = liked;
    setLiked(!wasLiked);
    setLikeCount((n) => n + (wasLiked ? -1 : 1));
    try {
      const res = await toggleLike(post.post_id);
      setLiked(res.liked);
      setLikeCount(res.like_count);
    } catch (e) {
      setLiked(wasLiked);
      setLikeCount((n) => n + (wasLiked ? 1 : -1));
      Alert.alert('Liken mislukt', friendlyError(e));
    }
  }

  async function loadComments() {
    try {
      const list = await postComments(post.post_id);
      setComments(list);
      setCommentCount(list.length);
    } catch (e) {
      Alert.alert('Reacties laden mislukt', friendlyError(e));
    }
  }

  function onToggleComments() {
    const next = !open;
    setOpen(next);
    if (next && comments === null) loadComments();
  }

  async function onSend() {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    try {
      await addComment(post.post_id, body);
      setText('');
      await loadComments();
    } catch (e) {
      Alert.alert('Reageren mislukt', friendlyError(e));
    } finally {
      setSending(false);
    }
  }

  function onDeleteComment(c: CommentItem) {
    Alert.alert('Reactie verwijderen?', undefined, [
      { text: 'Annuleren', style: 'cancel' },
      {
        text: 'Verwijderen',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteComment(c.comment_id);
            await loadComments();
          } catch (e) {
            Alert.alert('Verwijderen mislukt', friendlyError(e));
          }
        },
      },
    ]);
  }

  function onDeletePost() {
    Alert.alert('Bericht verwijderen?', 'Likes en reacties verdwijnen ook.', [
      { text: 'Annuleren', style: 'cancel' },
      {
        text: 'Verwijderen',
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePost(post.post_id);
            onDeleted(post.post_id);
          } catch (e) {
            Alert.alert('Verwijderen mislukt', friendlyError(e));
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Pressable onPress={() => openProfile(post.author_id, meId)}>
          <Avatar uri={post.author_avatar_url} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Pressable onPress={() => openProfile(post.author_id, meId)}>
            <Text style={styles.name}>{post.author_username ?? 'Onbekend'}</Text>
          </Pressable>
          <Text style={styles.meta}>
            {timeAgo(post.created_at)} · {VISIBILITY_LABEL[post.visibility]}
          </Text>
        </View>
        {isMine ? (
          <Pressable onPress={onDeletePost} hitSlop={10} accessibilityLabel="Bericht verwijderen">
            <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {post.body ? <Text style={styles.body}>{post.body}</Text> : null}
      {post.image_path ? (
        imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={[styles.image, styles.imageLoading]}>
            <ActivityIndicator color={colors.accent} />
          </View>
        )
      ) : null}

      <View style={styles.actions}>
        <Pressable style={styles.action} onPress={onLike}>
          <Ionicons name={liked ? 'heart' : 'heart-outline'} size={22} color={liked ? colors.danger : colors.textMuted} />
          <Text style={styles.actionText}>{likeCount}</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={onToggleComments}>
          <Ionicons name="chatbubble-outline" size={21} color={colors.textMuted} />
          <Text style={styles.actionText}>{commentCount}</Text>
        </Pressable>
      </View>

      {open ? (
        <View style={styles.comments}>
          {comments === null ? <ActivityIndicator color={colors.accent} /> : null}
          {comments?.map((c) => (
            <View key={c.comment_id} style={styles.row}>
              <Pressable onPress={() => openProfile(c.author_id, meId)}>
                <Avatar uri={c.author_avatar_url} size={30} />
              </Pressable>
              <View style={styles.bubble}>
                <Text style={styles.commentName}>{c.author_username ?? 'Onbekend'}</Text>
                <Text style={styles.commentBody}>{c.body}</Text>
                <Text style={styles.meta}>{timeAgo(c.created_at)}</Text>
              </View>
              {c.can_delete ? (
                <Pressable onPress={() => onDeleteComment(c)} hitSlop={10} accessibilityLabel="Reactie verwijderen">
                  <Ionicons name="close" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
          ))}
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={text}
              onChangeText={setText}
              placeholder="Schrijf een reactie..."
              placeholderTextColor={colors.textMuted}
              maxLength={500}
              editable={!sending}
            />
            <Pressable onPress={onSend} disabled={sending || !text.trim()} hitSlop={8}>
              <Ionicons name="send" size={22} color={text.trim() ? colors.accent : colors.border} />
            </Pressable>
          </View>
        </View>
      ) : null}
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
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { color: colors.text, fontSize: 15, fontWeight: '700' },
  meta: { color: colors.textMuted, fontSize: 12 },
  body: { color: colors.text, fontSize: 15, lineHeight: 21 },
  image: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.small, backgroundColor: colors.background },
  imageLoading: { alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 24, borderTopColor: colors.border, borderTopWidth: 1, paddingTop: 10 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionText: { color: colors.textMuted, fontSize: 14 },
  comments: { gap: 10 },
  bubble: { flex: 1, backgroundColor: colors.background, borderRadius: radius.small, padding: 8, gap: 2 },
  commentName: { color: colors.text, fontSize: 13, fontWeight: '700' },
  commentBody: { color: colors.text, fontSize: 14 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    color: colors.text,
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 14,
    fontSize: 14,
  },
});
