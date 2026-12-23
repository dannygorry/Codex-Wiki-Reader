import { CATEGORY_GROUPS } from '@codex/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTabGameId } from '../../../../data/GameIdContext';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ItemCard } from '../../../../components/ItemCard';
import { PressableLink } from '../../../../components/PressableLink';
import { SearchButton } from '../../../../components/SearchField';
import { SectionHeader } from '../../../../components/SectionHeader';
import { LoadingView, MessageView } from '../../../../components/StateView';
import { useBundles, useGame } from '../../../../data/BundleProvider';
import { useResolvedItems } from '../../../../data/hooks';
import { getCategories, getFeaturedItems, type CategorySummary } from '../../../../data/repo';
import { useQuery } from '../../../../data/useQuery';
import { useUserData } from '../../../../data/UserDataProvider';
import { listRecent } from '../../../../data/userRepo';
import { categoryHref } from '../../../../navigation';
import { fonts, makeStyles, radius, space } from '../../../../theme';

export default function GameHub() {
  const styles = useStyles();
  const gameId = useTabGameId();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const bundles = useBundles();
  const loaded = useGame(gameId);
  const { db: userDb } = useUserData();
  const [recentOpen, setRecentOpen] = useState(false);
  const [featuredOpen, setFeaturedOpen] = useState(false);
  const data = useQuery(loaded ? `hub:${gameId}` : null, async () => ({
    categories: await getCategories(loaded!.db),
    featured: await getFeaturedItems(loaded!.db, 10),
  }));
  const recent = useResolvedItems(`recent:${gameId}`, () =>
    userDb ? listRecent(userDb, 10, gameId) : Promise.resolve([]),
  );

  if (bundles.status === 'error')
    return <MessageView title="Couldn't open the game data" detail={bundles.error.message} />;
  if (bundles.status === 'loading' || data.status === 'loading') return <LoadingView />;
  if (!loaded) return <MessageView title="Game not found" />;
  if (data.status === 'error')
    return <MessageView title="Couldn't load this game" detail={data.error.message} />;

  const { game } = loaded;
  const { categories, featured } = data.data;
  const total = categories.reduce((n, c) => n + c.itemCount, 0);
  const groups = CATEGORY_GROUPS.map((g) => ({
    ...g,
    categories: categories.filter((c) => c.group === g.id),
  })).filter((g) => g.categories.length);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + space.md }]}
    >
      <Text style={styles.kicker}>{game.wikiName}</Text>
      <Text style={styles.title}>{game.name}</Text>
      <Text style={styles.subtitle}>
        {total} items · {categories.length} categories · offline
      </Text>

      <View style={styles.search}>
        <SearchButton
          placeholder={`Search ${game.name}`}
          onPress={() => router.navigate({ pathname: '/game/[gameId]/search', params: { gameId } })}
        />
      </View>

      {recent.status === 'ready' && recent.data.length ? (
        <>
          <SectionHeader
            title="Continue reading"
            open={recentOpen}
            onToggle={() => setRecentOpen(!recentOpen)}
          />
          {recentOpen ? (
            <View style={styles.row}>
              {recent.data.map((r) => (
                <ItemCard
                  key={r.item.id}
                  gameId={gameId}
                  item={r.item}
                  imagesEnabled={game.imagesEnabled}
                />
              ))}
            </View>
          ) : null}
        </>
      ) : null}

      {featured.length ? (
        <>
          <SectionHeader
            title="Popular pages"
            open={featuredOpen}
            onToggle={() => setFeaturedOpen(!featuredOpen)}
          />
          {featuredOpen ? (
            <View style={styles.row}>
              {featured.map((item) => (
                <ItemCard
                  key={item.id}
                  gameId={gameId}
                  item={item}
                  imagesEnabled={game.imagesEnabled}
                />
              ))}
            </View>
          ) : null}
        </>
      ) : null}

      {groups.map((g, i) => (
        <View key={g.id}>
          <SectionHeader
            title={g.label}
            action={
              i === 0
                ? {
                    label: 'All sections',
                    href: { pathname: '/game/[gameId]/sections', params: { gameId } },
                  }
                : undefined
            }
          />
          <View style={styles.grid}>
            {g.categories.map((c) => (
              <CategoryTile
                key={c.id}
                gameId={gameId}
                category={c}
                imagesEnabled={game.imagesEnabled}
              />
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

function CategoryTile({
  gameId,
  category,
  imagesEnabled,
}: {
  gameId: string;
  category: CategorySummary;
  imagesEnabled: boolean;
}) {
  const styles = useStyles();
  return (
    <PressableLink
      href={categoryHref(gameId, category.id)}
      style={styles.tile}
      pressedOpacity={0.8}
    >
      {imagesEnabled && category.coverImageUrl ? (
        <Image
          source={{ uri: category.coverImageUrl }}
          style={styles.tileImage}
          contentFit="contain"
          cachePolicy="disk"
        />
      ) : null}
      <LinearGradient
        colors={['rgba(19,24,33,0)', 'rgba(19,24,33,0.96)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 0.75 }}
        style={StyleSheet.absoluteFill}
      />
      <Text style={styles.tileName}>{category.name}</Text>
      <Text style={styles.tileCount}>{category.itemCount} items</Text>
    </PressableLink>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl * 2 },
  kicker: {
    fontFamily: fonts.heading,
    fontSize: 12,
    color: colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  title: { fontFamily: fonts.headingBold, fontSize: 34, color: colors.headerText, marginTop: 2 },
  subtitle: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted, marginTop: space.xs },
  search: { marginTop: space.lg },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: {
    width: '47.5%',
    height: 128,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  tileImage: { position: 'absolute', top: 6, right: -8, width: '75%', height: '80%' },
  tileName: { fontFamily: fonts.heading, fontSize: 17, color: colors.text },
  tileCount: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  credit: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textMuted,
    marginTop: space.xl * 1.5,
    lineHeight: 18,
  },
  version: { fontFamily: fonts.body, fontSize: 11, color: colors.border, marginTop: space.sm },
}));
