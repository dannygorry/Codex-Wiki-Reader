import type { Item } from '@codex/shared';
import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { itemHref } from '../navigation';
import { colors, fonts, radius, space } from '../theme';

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
  return (
    <Link href={itemHref(gameId, item.id)} asChild>
      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        accessibilityRole="button"
      >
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
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 136,
    padding: space.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.7 },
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
});
