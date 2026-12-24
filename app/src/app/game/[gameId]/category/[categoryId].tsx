import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { Chips } from '../../../../components/Chips';
import { ItemRow, RowSeparator } from '../../../../components/ItemRow';
import { LoadingView, MessageView } from '../../../../components/StateView';
import { useGame } from '../../../../data/BundleProvider';
import { getCategory, getItems } from '../../../../data/repo';
import { useQuery } from '../../../../data/useQuery';
import { useMasteryState } from '../../../../tools/useRelicPicks';
import { fonts, makeStyles, space } from '../../../../theme';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'mastered', label: 'Mastered' },
  { id: 'to-master', label: 'To master' },
];

export default function CategoryList() {
  const styles = useStyles();
  const { gameId, categoryId } = useLocalSearchParams<{ gameId: string; categoryId: string }>();
  const loaded = useGame(gameId);
  const [filter, setFilter] = useState('all');
  const data = useQuery(loaded ? `items:${gameId}:${categoryId}` : null, async () => ({
    category: await getCategory(loaded!.db, categoryId),
    items: await getItems(loaded!.db, categoryId),
  }));
  // Marks from the Mastery tracker; only categories with masterable items get the filters.
  const mastery = useMasteryState(loaded?.db ?? null, gameId);
  const masterable = useMemo(() => new Set(mastery?.items.map((i) => i.id)), [mastery]);

  if (!loaded || data.status === 'loading') return <LoadingView />;
  if (data.status === 'error')
    return <MessageView title="Couldn't load this list" detail={data.error.message} />;
  if (!data.data.category) return <MessageView title="Category not found" />;

  const { category, items } = data.data;
  const imagesEnabled = loaded.game.imagesEnabled;
  const shown =
    filter === 'all' || !mastery
      ? items
      : items.filter(
          (i) => masterable.has(i.id) && mastery.mastered.has(i.id) === (filter === 'mastered'),
        );
  const masterableCount = items.filter((i) => masterable.has(i.id)).length;
  const doneCount = items.filter((i) => mastery?.mastered.has(i.id)).length;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: category.name }} />
      <FlatList
        data={shown}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            {masterableCount ? (
              <Chips chips={FILTERS} active={filter} onChange={setFilter} />
            ) : null}
            <Text style={styles.hint}>
              {masterableCount
                ? `${items.length} items · ${doneCount} of ${masterableCount} mastered`
                : `${items.length} items`}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <ItemRow gameId={gameId} item={item} imagesEnabled={imagesEnabled} />
        )}
        ItemSeparatorComponent={RowSeparator}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {filter === 'mastered'
              ? 'Nothing here is marked mastered yet. Mark items in the Mastery tab.'
              : 'Everything here is mastered.'}
          </Text>
        }
        initialNumToRender={16}
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  header: { paddingBottom: space.md },
  hint: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: space.sm },
  empty: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textMuted,
    paddingVertical: space.xl,
  },
}));
