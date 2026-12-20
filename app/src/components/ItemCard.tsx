import type { Item } from '@codex/shared';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { itemHref } from '../navigation';
import { fonts, makeStyles, radius, space } from '../theme';
import { PressableLink } from './PressableLink';

/** A card for horizontal rows such as "Popular pages" and "Continue reading". */
export function ItemCard({
  gameId,
  item,
  caption,
  imagesEnabled = true,
}: {
  gameId: string;
  item: Item;
  caption?: string;
  imagesEnabled?: boolean;
}) {
  const styles = useStyles();
  return (
    <PressableLink href={itemHref(gameId, item.id)} style={styles.card}>
      <View style={styles.imageWrap}>
        {imagesEnabled && item.imageUrl ? (
          <Image
            source={{ uri: item.imageUrl }}
            style={styles.image}
            contentFit="contain"
            cachePolicy="disk"
          />
        ) : null}
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {item.name}
      </Text>
      <Text style={styles.caption} numberOfLines={1}>
        {caption ?? item.type}
      </Text>
    </PressableLink>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    width: 136,
    padding: space.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  imageWrap: {
    height: 104,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    marginBottom: space.sm,
    overflow: 'hidden',
  },
  image: { flex: 1 },
  name: { fontFamily: fonts.heading, fontSize: 14, color: colors.text },
  caption: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 2 },
}));
