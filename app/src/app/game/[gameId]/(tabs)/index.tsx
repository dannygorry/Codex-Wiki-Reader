import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableLink } from '../../../../components/PressableLink';
import { SearchButton } from '../../../../components/SearchField';
import { SectionHeader } from '../../../../components/SectionHeader';
import { LoadingView, MessageView } from '../../../../components/StateView';
import { useBundles, useGame } from '../../../../data/BundleProvider';
import { useTabGameId } from '../../../../data/GameIdContext';
import { FissureList } from '../../../../live/FissureList';
import { BaroCard, CyclesCard, LiveStatus, SortieCard } from '../../../../live/LiveSections';
import { useNow } from '../../../../live/useNow';
import { useWorldState } from '../../../../live/useWorldState';
import { useYourRelics } from '../../../../live/useYourRelics';
import { VarziaCard } from '../../../../live/VarziaCard';
import { fissuresForEra } from '../../../../live/worldState';
import { fonts, makeStyles, radius, space, useColors } from '../../../../theme';
import { splitRelicName } from '../../../../tools/eras';
import { progress } from '../../../../tools/mastery';
import { EraEmblem } from '../../../../tools/relicViews';

/** Home: today's world state and the player's mastery, side by side. */
export default function Home() {
  const styles = useStyles();
  const colors = useColors();
  const gameId = useTabGameId();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const bundles = useBundles();
  const loaded = useGame(gameId);
  const live = useWorldState();
  const now = useNow();
  const yours = useYourRelics(loaded?.db ?? null, gameId);

  if (bundles.status === 'error')
    return <MessageView title="Couldn't open the game data" detail={bundles.error.message} />;
  if (bundles.status === 'loading') return <LoadingView />;
  if (!loaded) return <MessageView title="Game not found" />;

  const state = live.state;
  const best = yours.picks[0];
  const bestEra = best ? splitRelicName(best.name).era : null;
  const bestFissures = state && bestEra ? fissuresForEra(state.fissures, bestEra, now) : [];
  const stats = yours.mastery ? progress(yours.mastery.items, yours.mastery.mastered) : null;
  const percent = stats?.totalPoints ? (stats.points / stats.totalPoints) * 100 : 0;
  const fissuresHref = (era?: string) => ({
    pathname: '/game/[gameId]/fissures' as const,
    params: era ? { gameId, era } : { gameId },
  });

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + space.md }]}
      refreshControl={
        <RefreshControl
          refreshing={live.refreshing}
          onRefresh={live.refresh}
          tintColor={colors.accent}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }
    >
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Codex</Text>
          <Text style={styles.subtitle}>Warframe companion</Text>
        </View>
        <Pressable
          onPress={() =>
            router.navigate({ pathname: '/game/[gameId]/appearance', params: { gameId } })
          }
          accessibilityRole="button"
          accessibilityLabel="Appearance"
          hitSlop={8}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <Ionicons name="color-palette-outline" size={22} color={colors.text} />
        </Pressable>
      </View>
      <View style={styles.search}>
        <SearchButton
          placeholder="Search items and pages"
          onPress={() => router.navigate({ pathname: '/game/[gameId]/search', params: { gameId } })}
        />
      </View>
      <View style={styles.status}>
        <LiveStatus live={live} onRefresh={live.refresh} />
      </View>

      {best ? (
        <>
          <SectionHeader title="Best relic to open" />
          <PressableLink href={fissuresHref(bestEra ?? undefined)} style={styles.best}>
            <EraEmblem relicName={best.name} />
            <View style={styles.bestText}>
              <Text style={styles.bestName}>{best.name} Relic</Text>
              <Text style={styles.bestMeta}>
                {Math.round(best.score).toLocaleString()} mastery points per opening
              </Text>
              {state ? (
                <Text style={[styles.bestMeta, bestFissures.length > 0 && styles.accent]}>
                  {bestFissures.length === 0
                    ? `No ${bestEra} or Omnia fissures open now`
                    : `${bestFissures.length} ${bestFissures.length === 1 ? 'fissure' : 'fissures'} open for it now`}
                </Text>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </PressableLink>
        </>
      ) : null}

      {state ? (
        <>
          <SectionHeader title="Fissures" action={{ label: 'See all', href: fissuresHref() }} />
          <FissureList fissures={state.fissures} now={now} yourEras={yours.eras} limit={6} />

          {state.cycles.length ? (
            <>
              <SectionHeader title="Cycles" />
              <CyclesCard cycles={state.cycles} now={now} />
            </>
          ) : null}

          {state.sortie && state.sortie.expiry > now ? (
            <>
              <SectionHeader title="Sortie" />
              <SortieCard sortie={state.sortie} now={now} />
            </>
          ) : null}

          {state.voidTrader && state.voidTrader.expiry > now ? (
            <>
              <SectionHeader title="Baro Ki'Teer" />
              <BaroCard trader={state.voidTrader} now={now} />
            </>
          ) : null}

          {state.varzia && state.varzia.expiry > now ? (
            <>
              <SectionHeader title="Prime Resurgence" />
              <VarziaCard
                varzia={state.varzia}
                now={now}
                db={loaded.db}
                mastered={yours.mastery?.mastered ?? null}
              />
            </>
          ) : null}
        </>
      ) : live.status === 'loading' ? (
        <LoadingView />
      ) : null}

      {stats ? (
        <>
          <SectionHeader title="Mastery" />
          <PressableLink
            href={{ pathname: '/game/[gameId]/mastery', params: { gameId } }}
            style={styles.mastery}
          >
            <View style={styles.masteryTop}>
              <Text style={styles.masteryCount}>
                {stats.done}
                <Text style={styles.masteryOf}> / {stats.total} mastered</Text>
              </Text>
              <Text style={styles.accentBold}>
                {percent < 10 ? Math.floor(percent * 10) / 10 : Math.floor(percent)}%
              </Text>
            </View>
            <View style={styles.bar}>
              <View style={[styles.fill, { width: `${percent}%` }]} />
            </View>
            <Text style={styles.bestMeta}>
              {(stats.totalPoints - stats.points).toLocaleString()} mastery points still to earn
            </Text>
          </PressableLink>
        </>
      ) : null}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl * 2 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  headerText: { flex: 1 },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginTop: space.xs,
  },
  pressed: { opacity: 0.7 },
  title: { fontFamily: fonts.headingBold, fontSize: 34, color: colors.headerText },
  subtitle: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted, marginTop: 2 },
  search: { marginTop: space.lg },
  status: { marginTop: space.md },
  best: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  bestText: { flex: 1, gap: 2 },
  bestName: { fontFamily: fonts.heading, fontSize: 17, color: colors.text },
  bestMeta: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  accent: { color: colors.accent },
  accentBold: { fontFamily: fonts.headingBold, fontSize: 16, color: colors.accent },
  mastery: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  masteryTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  masteryCount: { fontFamily: fonts.headingBold, fontSize: 22, color: colors.text },
  masteryOf: { fontFamily: fonts.heading, fontSize: 14, color: colors.textMuted },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceRaised, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.progress },
}));
