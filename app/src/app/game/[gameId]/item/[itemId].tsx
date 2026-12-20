import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { ArticleView } from '../../../../components/ArticleView';
import { LoadingView, MessageView } from '../../../../components/StateView';
import { useGame } from '../../../../data/BundleProvider';
import { useSavedToggle } from '../../../../data/hooks';
import { getArticle, getItem } from '../../../../data/repo';
import { useQuery } from '../../../../data/useQuery';
import { useUserData } from '../../../../data/UserDataProvider';
import { recordRead } from '../../../../data/userRepo';
import { decodeId, toolHref } from '../../../../navigation';
import { useColors } from '../../../../theme';

export default function ItemScreen() {
  const params = useLocalSearchParams<{ gameId: string; itemId: string }>();
  const { gameId } = params;
  const itemId = decodeId(params.itemId);
  const loaded = useGame(gameId);
  const data = useQuery(loaded ? `item:${gameId}:${itemId}` : null, async () => {
    const item = await getItem(loaded!.db, itemId);
    const article = item?.articleId ? await getArticle(loaded!.db, item.articleId) : null;
    return { item, article };
  });

  if (!loaded || data.status === 'loading') return <LoadingView />;
  if (data.status === 'error')
    return <MessageView title="Couldn't open this page" detail={data.error.message} />;
  const { item, article } = data.data;
  if (!item) return <MessageView title="Item not found" />;

  return (
    <ArticleView
      game={loaded.game}
      db={loaded.db}
      article={article}
      item={item}
      actions={
        <>
          <CompareButton gameId={gameId} itemId={item.id} />
          <SaveAndTrack gameId={gameId} itemId={item.id} />
        </>
      }
    />
  );
}

/** Opens the Compare tool with this item already chosen. */
function CompareButton({ gameId, itemId }: { gameId: string; itemId: string }) {
  const colors = useColors();
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push(toolHref(gameId, 'compare', { a: itemId }))}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Compare with another item"
      style={styles.saveButton}
    >
      <Ionicons name="git-compare-outline" size={20} color={colors.accent} />
    </Pressable>
  );
}

/** The Save button. Opening an item also adds it to "Continue reading". */
function SaveAndTrack({ gameId, itemId }: { gameId: string; itemId: string }) {
  const colors = useColors();
  const ref = useMemo(() => ({ gameId, itemId }), [gameId, itemId]);
  const { saved, toggle } = useSavedToggle(ref);
  const { db: userDb, write } = useUserData();
  useEffect(() => {
    if (userDb) void write((udb) => recordRead(udb, ref));
  }, [userDb, write, ref]);

  return (
    <Pressable
      onPress={toggle}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={saved ? 'Remove from saved' : 'Save'}
      style={styles.saveButton}
    >
      <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={20} color={colors.accent} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  saveButton: { width: 34, height: 30, alignItems: 'center', justifyContent: 'center' },
});
