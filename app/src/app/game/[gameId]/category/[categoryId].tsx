import type { Item } from '@codex/shared';
import { Image } from 'expo-image';
import { Link, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Chips } from '../../../../components/Chips';
import { RankBadge } from '../../../../components/RankBadge';
import { LoadingView, MessageView } from '../../../../components/StateView';
import { useGame } from '../../../../data/BundleProvider';
import { getCategory, getItems } from '../../../../data/repo';
import { useQuery } from '../../../../data/useQuery';
import { itemHref } from '../../../../navigation';
import { colors, fonts, radius, space } from '../../../../theme';

const FILTERS = [
  { id: 'all', label: 'All' },
  // Mastery tracking arrives with profile lookup in phase 2.
  { id: 'mastered', label: 'Mastered', disabled: true },
  { id: 'to-master', label: 'To master', disabled: true },
];

export default function CategoryList() {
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
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        initialNumToRender={16}
      />
    </View>
  );
}

function ItemRow({
  gameId,
  item,
  imagesEnabled,
}: {
  gameId: string;
  item: Item;
  imagesEnabled: boolean;
}) {
  return (
    <Link href={itemHref(gameId, item.id)} asChild>
      <Pressable style={styles.row} accessibilityRole="button">
        <View style={styles.thumb}>
          {imagesEnabled && item.imageUrl ? (
            <Image
              source={{ uri: item.imageUrl }}
              style={styles.thumbImage}
              contentFit="contain"
              cachePolicy="disk"
            />
          ) : null}
        </View>
        <View style={styles.rowText}>
          <Text style={styles.name} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {item.type}
            {item.masteryReq !== null ? ` · MR ${item.masteryReq}` : ''}
            {item.articleId ? '' : ' · no wiki article'}
          </Text>
        </View>
        <RankBadge maxRank={item.maxRank} />
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  header: { paddingBottom: space.md },
  hint: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, gap: space.md },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImage: { width: 48, height: 48 },
  rowText: { flex: 1 },
  name: { fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 64 },
});
