import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { friendlyError } from '@/features/profile/ProfileProvider';
import { colors } from '@/theme';

import { PAGE_SIZE, profilePosts, signedImageUrls, timelinePosts, type PostItem } from './api';
import { Composer } from './Composer';
import { PostCard } from './PostCard';

type Props = {
  /** Van wie de berichten zijn. Laat je dit weg, dan toont de lijst de tijdlijn van je gym. */
  userId?: string;
  meId: string;
  /** Alles wat boven de berichten staat (bijvoorbeeld de profielkop). */
  header: React.ReactNode;
  /** Toon het vak "Wat wil je delen?" (alleen op je eigen profiel). */
  showComposer?: boolean;
  /** Verandert dit getal, dan laadt de lijst opnieuw. */
  refreshKey?: number;
  onRefresh?: () => void;
};

// Lijst met berichten (van een profiel, of de tijdlijn van je gym), met een kop en het invoervak bovenaan.
export function ProfileFeed({ userId, meId, header, showComposer, refreshKey = 0, onRefresh }: Props) {
  const [posts, setPosts] = useState<PostItem[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const addUrls = useCallback(async (items: PostItem[]) => {
    const paths = items.map((p) => p.image_path).filter((p): p is string => !!p);
    try {
      const fresh = await signedImageUrls(paths);
      setUrls((old) => ({ ...old, ...fresh }));
    } catch (e) {
      console.warn('Foto-adressen laden mislukt:', e instanceof Error ? e.message : e);
    }
  }, []);

  const fetchPage = useCallback(
    (before?: string) => (userId ? profilePosts(userId, before) : timelinePosts(before)),
    [userId],
  );

  const load = useCallback(async () => {
    try {
      setError(null);
      const items = await fetchPage();
      setPosts(items);
      setHasMore(items.length === PAGE_SIZE);
      await addUrls(items);
    } catch (e) {
      setError(friendlyError(e));
      setPosts((old) => old ?? []);
    }
  }, [fetchPage, addUrls]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  async function onPullRefresh() {
    setRefreshing(true);
    await load();
    onRefresh?.();
    setRefreshing(false);
  }

  async function onLoadMore() {
    if (!posts || posts.length === 0) return;
    setLoadingMore(true);
    try {
      const items = await fetchPage(posts[posts.length - 1].created_at);
      setPosts([...posts, ...items]);
      setHasMore(items.length === PAGE_SIZE);
      await addUrls(items);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <FlatList
      data={posts ?? []}
      keyExtractor={(p) => p.post_id}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onPullRefresh} tintColor={colors.accent} />}
      ListHeaderComponent={
        <View>
          {header}
          {showComposer ? <Composer onPosted={load} /> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      }
      renderItem={({ item }) => (
        <PostCard
          post={item}
          imageUrl={item.image_path ? urls[item.image_path] : undefined}
          meId={meId}
          onDeleted={(id) => setPosts((old) => (old ?? []).filter((p) => p.post_id !== id))}
        />
      )}
      ListEmptyComponent={
        posts === null ? (
          <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
        ) : (
          <Text style={styles.empty}>{userId ? 'Nog geen berichten.' : 'Nog geen berichten in je gym. Plaats het eerste!'}</Text>
        )
      }
      ListFooterComponent={
        hasMore ? (
          <View style={styles.footer}>
            <Button title="Meer laden" variant="secondary" onPress={onLoadMore} busy={loadingMore} />
          </View>
        ) : (
          <View style={{ height: 24 }} />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  error: { color: colors.danger, marginHorizontal: 16, marginBottom: 8 },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: 16 },
  footer: { alignItems: 'center', paddingVertical: 16 },
});
