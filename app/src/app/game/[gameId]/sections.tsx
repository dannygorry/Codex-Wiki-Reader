import { CATEGORY_GROUPS } from '@codex/shared';
import { Image } from 'expo-image';
import { Link, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LoadingView, MessageView } from '../../../components/StateView';
import { useGame } from '../../../data/BundleProvider';
import { getCategories } from '../../../data/repo';
import { useQuery } from '../../../data/useQuery';
import { categoryHref } from '../../../navigation';
import { colors, fonts, radius, space } from '../../../theme';

/** Every category in the game's wiki, in the shared groups. */
export default function AllSections() {
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  const loaded = useGame(gameId);
  const categories = useQuery(loaded ? `sections:${gameId}` : null, () =>
    getCategories(loaded!.db),
  );

  if (!loaded || categories.status === 'loading') return <LoadingView />;
  if (categories.status === 'error')
    return <MessageView title="Couldn't load sections" detail={categories.error.message} />;

  const groups = CATEGORY_GROUPS.map((g) => ({
    ...g,
    categories: categories.data.filter((c) => c.group === g.id),
  })).filter((g) => g.categories.length);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {groups.map((g) => (
        <View key={g.id} style={styles.group}>
          <Text style={styles.groupLabel}>{g.label}</Text>
          <View style={styles.card}>
            {g.categories.map((c, i) => (
              <Link key={c.id} href={categoryHref(gameId, c.id)} asChild>
                <Pressable
                  style={({ pressed }) => [
                    styles.row,
                    i > 0 && styles.rowBorder,
                    pressed && { opacity: 0.6 },
                  ]}
                >
                  <View style={styles.thumb}>
                    {loaded.game.imagesEnabled && c.coverImageUrl ? (
                      <Image
                        source={{ uri: c.coverImageUrl }}
                        style={styles.thumbImage}
                        contentFit="contain"
                        cachePolicy="disk"
                      />
                    ) : null}
                  </View>
                  <Text style={styles.name}>{c.name}</Text>
                  <Text style={styles.count}>{c.itemCount}</Text>
                </Pressable>
              </Link>
            ))}
          </View>
        </View>
      ))}
      <Text style={styles.note}>
        More sections (mods, arcanes, resources, missions, lore) arrive as the wiki sync grows.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, paddingBottom: space.xl * 2 },
  group: { marginBottom: space.xl },
  groupLabel: {
    fontFamily: fonts.heading,
    fontSize: 13,
    color: colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: space.sm,
  },
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', padding: space.md, gap: space.md },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  thumb: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  thumbImage: { flex: 1 },
  name: { flex: 1, fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  count: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted },
  note: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, lineHeight: 19 },
});
