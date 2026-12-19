import type { Item } from '@codex/shared';
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { itemHref } from '../navigation';
import { colors, fonts, radius, space } from '../theme';
import { PressableLink } from './PressableLink';
import { RankBadge } from './RankBadge';

/** One item in a list: thumbnail, name, a meta line and the rank badge. */
export function ItemRow({
  gameId,
  item,
  imagesEnabled = true,
  meta,
  below,
  onPress,
}: {
  gameId: string;
  item: Item;
  imagesEnabled?: boolean;
  /** Replaces the default "type · MR" line. */
  meta?: string;
  /** Extra content under the meta line, e.g. a search snippet. */
  below?: ReactNode;
  /** Picks the item instead of opening it, e.g. in a tool. */
  onPress?: (item: Item) => void;
}) {
  const content = (
    <>
      <View style={styles.thumb}>
        {imagesEnabled && item.imageUrl ? (
          <Image
            source={{ uri: item.imageUrl }}
            style={styles.thumbImage}
            contentFit="contain"
            cachePolicy="disk"
          />
        ) : (
          <Text style={styles.initial}>{item.name.slice(0, 1)}</Text>
        )}
      </View>
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {meta ??
            `${item.type}${item.masteryReq ? ` · MR ${item.masteryReq}` : ''}${
              item.articleId ? '' : ' · no wiki article'
            }`}
        </Text>
        {below}
      </View>
      <RankBadge maxRank={item.maxRank} />
    </>
  );
  return onPress ? (
    <Pressable style={styles.row} onPress={() => onPress(item)} accessibilityRole="button">
      {content}
    </Pressable>
  ) : (
    <PressableLink href={itemHref(gameId, item.id)} style={styles.row} pressedOpacity={0.6}>
      {content}
    </PressableLink>
  );
}

export function RowSeparator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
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
  initial: { fontFamily: fonts.headingBold, fontSize: 20, color: colors.textMuted },
  text: { flex: 1 },
  name: { fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 64 },
});
