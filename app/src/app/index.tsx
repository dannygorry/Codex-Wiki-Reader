import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ItemCard } from '../components/ItemCard';
import { PressableLink } from '../components/PressableLink';
import { SearchButton } from '../components/SearchField';
import { SectionHeader } from '../components/SectionHeader';
import { LoadingView, MessageView } from '../components/StateView';
import { useBundles, type LoadedGame } from '../data/BundleProvider';
import { useResolvedItems } from '../data/hooks';
import { getCategories, getFeaturedItems } from '../data/repo';
import { useQuery } from '../data/useQuery';
import { useUserData } from '../data/UserDataProvider';
import { listPinnedGames, listRecent, setPinned } from '../data/userRepo';
import { hubHref } from '../navigation';
import { colors, fonts, radius, space } from '../theme';

export default function Home() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const bundles = useBundles();
  const { db: userDb, version } = useUserData();
  const pinned = useQuery(userDb ? `pins:${version}` : null, () => listPinnedGames(userDb!));
  const recent = useResolvedItems('recent', () =>
    userDb ? listRecent(userDb, 12) : Promise.resolve([]),
  );

  if (bundles.status === 'error') {
    return <MessageView title="Couldn't open the game data" detail={bundles.error.message} />;
  }
  if (bundles.status === 'loading') return <LoadingView />;

  const games = Object.values(bundles.games);
  const pinnedIds = pinned.status === 'ready' ? pinned.data : [];
  const pinnedGames = pinnedIds.map((id) => bundles.games[id]).filter((g): g is LoadedGame => !!g);
  const otherGames = games.filter((g) => !pinnedIds.includes(g.game.id));

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg }]}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.brand}>Codex</Text>
      <Text style={styles.tagline}>Game wikis, made readable. Works offline.</Text>

      <View style={styles.search}>
        <SearchButton placeholder="Search all wikis" onPress={() => router.push('/search')} />
      </View>

      {pinnedGames.length ? (
        <>
          <SectionHeader title="Pinned games" />
          {pinnedGames.map((g) => (
            <GameHero key={g.game.id} loaded={g} pinned />
          ))}
        </>
      ) : null}

      {recent.status === 'ready' && recent.data.length ? (
        <>
          <SectionHeader title="Continue reading" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.row}
          >
            {recent.data.map((r) => (
              <ItemCard
                key={`${r.gameId}|${r.item.id}`}
                gameId={r.gameId}
                item={r.item}
                caption={r.gameName}
              />
            ))}
          </ScrollView>
        </>
      ) : null}

      {otherGames.length ? (
        <>
          <SectionHeader title={pinnedGames.length ? 'More games' : 'Games'} />
          {otherGames.map((g) => (
            <GameHero key={g.game.id} loaded={g} pinned={false} />
          ))}
        </>
      ) : null}

      <Text style={styles.footer}>More games are coming. Each wiki is credited on every page.</Text>
    </ScrollView>
  );
}

/** A large card for a game: featured artwork, name, size, and a pin toggle. */
function GameHero({ loaded, pinned }: { loaded: LoadedGame; pinned: boolean }) {
  const { write } = useUserData();
  const { game, db } = loaded;
  const info = useQuery(`hero:${game.id}`, async () => {
    const [featured, categories] = await Promise.all([getFeaturedItems(db, 4), getCategories(db)]);
    return {
      images: featured.map((i) => i.imageUrl).filter((u): u is string => !!u),
      itemCount: categories.reduce((n, c) => n + c.itemCount, 0),
      categoryCount: categories.length,
    };
  });
  const data = info.status === 'ready' ? info.data : null;

  return (
    <PressableLink href={hubHref(game.id)} style={styles.hero} pressedOpacity={0.85}>
      <View style={styles.heroArt}>
        {game.imagesEnabled
          ? data?.images
              .slice(0, 3)
              .map((uri, i) => (
                <Image
                  key={uri}
                  source={{ uri }}
                  style={[styles.heroImage, { left: `${i * 30}%`, opacity: i === 0 ? 1 : 0.55 }]}
                  contentFit="contain"
                  cachePolicy="disk"
                />
              ))
          : null}
        <LinearGradient
          colors={['rgba(11,14,19,0)', 'rgba(11,14,19,0.95)']}
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0.2 }}
          end={{ x: 0, y: 1 }}
        />
      </View>
      <View style={styles.heroText}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroName}>{game.name}</Text>
          <Text style={styles.heroMeta}>
            {data ? `${data.itemCount} items · ${data.categoryCount} categories` : ' '}
          </Text>
        </View>
        <Pressable
          hitSlop={12}
          onPress={(e) => {
            // On web the card is a link: keep this tap from also opening the game.
            e.preventDefault();
            void write((udb) => setPinned(udb, game.id, !pinned));
          }}
          accessibilityLabel={pinned ? `Unpin ${game.name}` : `Pin ${game.name}`}
        >
          <Ionicons name={pinned ? 'star' : 'star-outline'} size={22} color={colors.accent} />
        </Pressable>
      </View>
    </PressableLink>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl * 2 },
  brand: { fontFamily: fonts.headingBold, fontSize: 36, color: colors.text, letterSpacing: -0.5 },
  tagline: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted, marginTop: space.xs },
  search: { marginTop: space.lg },
  row: { gap: space.md, paddingRight: space.lg },
  hero: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
    marginBottom: space.md,
  },
  heroArt: { height: 150, backgroundColor: colors.surfaceRaised },
  heroImage: { position: 'absolute', top: 8, bottom: 0, width: '40%' },
  heroText: { flexDirection: 'row', alignItems: 'center', padding: space.lg, paddingTop: space.sm },
  heroName: { fontFamily: fonts.headingBold, fontSize: 24, color: colors.text },
  heroMeta: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  footer: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: space.xl * 1.5,
  },
});
