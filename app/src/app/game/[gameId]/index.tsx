import { CATEGORY_GROUPS } from '@codex/shared';
import { Link, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LoadingView, MessageView } from '../../../components/StateView';
import { useBundles, useGame } from '../../../data/BundleProvider';
import { getCategories } from '../../../data/repo';
import { useQuery } from '../../../data/useQuery';
import { categoryHref } from '../../../navigation';
import { colors, fonts, radius, space } from '../../../theme';

export default function GameHub() {
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  const bundles = useBundles();
  const loaded = useGame(gameId);
  const categories = useQuery(loaded ? `cats:${gameId}` : null, () => getCategories(loaded!.db));

  if (bundles.status === 'error')
    return <MessageView title="Couldn't open the game data" detail={bundles.error.message} />;
  if (bundles.status === 'loading' || categories.status === 'loading') return <LoadingView />;
  if (!loaded) return <MessageView title="Game not found" />;
  if (categories.status === 'error')
    return <MessageView title="Couldn't load categories" detail={categories.error.message} />;

  const { game } = loaded;
  const total = categories.data.reduce((n, c) => n + c.itemCount, 0);
  const groups = CATEGORY_GROUPS.map((g) => ({
    ...g,
    categories: categories.data.filter((c) => c.group === g.id),
  })).filter((g) => g.categories.length);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: '' }} />
      <Text style={styles.title}>{game.name}</Text>
      <Text style={styles.subtitle}>{total} items · works offline</Text>

      {groups.map((g) => (
        <View key={g.id} style={styles.group}>
          <Text style={styles.groupLabel}>{g.label}</Text>
          <View style={styles.grid}>
            {g.categories.map((c) => (
              <Link key={c.id} href={categoryHref(game.id, c.id)} asChild>
                <Pressable style={styles.tile} accessibilityRole="button">
                  <Text style={styles.tileName}>{c.name}</Text>
                  <Text style={styles.tileCount}>{c.itemCount} items</Text>
                </Pressable>
              </Link>
            ))}
          </View>
        </View>
      ))}

      <Text style={styles.credit}>
        Articles from the {game.wikiName}, {game.license.name}. Item data from WFCD. Game content
        and artwork © Digital Extremes.
      </Text>
      <Text style={styles.version}>Data version {loaded.contentVersion}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, paddingBottom: space.xl * 2 },
  title: { fontFamily: fonts.headingBold, fontSize: 34, color: colors.text },
  subtitle: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted, marginTop: space.xs },
  group: { marginTop: space.xl },
  groupLabel: {
    fontFamily: fonts.heading,
    fontSize: 13,
    color: colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: space.md,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: {
    width: '47.5%',
    minHeight: 92,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    justifyContent: 'space-between',
  },
  tileName: { fontFamily: fonts.heading, fontSize: 17, color: colors.text },
  tileCount: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  credit: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textMuted,
    marginTop: space.xl * 1.5,
    lineHeight: 18,
  },
  version: { fontFamily: fonts.body, fontSize: 11, color: colors.border, marginTop: space.sm },
});
