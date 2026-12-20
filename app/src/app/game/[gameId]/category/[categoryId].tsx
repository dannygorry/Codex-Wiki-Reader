import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { Chips } from '../../../../components/Chips';
import { ItemRow, RowSeparator } from '../../../../components/ItemRow';
import { LoadingView, MessageView } from '../../../../components/StateView';
import { useGame } from '../../../../data/BundleProvider';
import { getCategory, getItems } from '../../../../data/repo';
import { useQuery } from '../../../../data/useQuery';
import { fonts, makeStyles, space } from '../../../../theme';

const FILTERS = [
  { id: 'all', label: 'All' },
  // Mastery tracking arrives with profile lookup in phase 2.
  { id: 'mastered', label: 'Mastered', disabled: true },
  { id: 'to-master', label: 'To master', disabled: true },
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

  if (!loaded || data.status === 'loading') return <LoadingView />;
  if (data.status === 'error')
    return <MessageView title="Couldn't load this list" detail={data.error.message} />;
  if (!data.data.category) return <MessageView title="Category not found" />;

  const { category, items } = data.data;
  const imagesEnabled = loaded.game.imagesEnabled;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: category.name }} />
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <Chips chips={FILTERS} active={filter} onChange={setFilter} />
            <Text style={styles.hint}>
              {items.length} items · mastery tracking comes with profile connect
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <ItemRow gameId={gameId} item={item} imagesEnabled={imagesEnabled} />
        )}
        ItemSeparatorComponent={RowSeparator}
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
}));
