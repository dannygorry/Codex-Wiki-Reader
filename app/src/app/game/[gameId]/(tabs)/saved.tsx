import { useTabGameId } from '../../../../data/GameIdContext';
import { SectionList, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ItemRow, RowSeparator } from '../../../../components/ItemRow';
import { LoadingView } from '../../../../components/StateView';
import { useGame } from '../../../../data/BundleProvider';
import { useResolvedItems } from '../../../../data/hooks';
import { useUserData } from '../../../../data/UserDataProvider';
import { clearHistory, listRecent, listSaved } from '../../../../data/userRepo';
import { fonts, makeStyles, space } from '../../../../theme';

export default function SavedTab() {
  const styles = useStyles();
  const gameId = useTabGameId();
  const loaded = useGame(gameId);
  const { db, write } = useUserData();
  const saved = useResolvedItems(`saved-list:${gameId}`, () =>
    db ? listSaved(db, gameId) : Promise.resolve([]),
  );
  const recent = useResolvedItems(`history:${gameId}`, () =>
    db ? listRecent(db, 30, gameId) : Promise.resolve([]),
  );

  if (!loaded || saved.status !== 'ready' || recent.status !== 'ready') return <LoadingView />;

  const sections = [
    {
      key: 'saved',
      title: 'Saved',
      data: saved.data,
      empty: 'Tap the bookmark on any page to keep it here.',
    },
    {
      key: 'recent',
      title: 'Recently read',
      data: recent.data,
      empty: 'Pages you open show up here.',
    },
  ];

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Text style={styles.title}>Saved</Text>
      <SectionList
        sections={sections}
        keyExtractor={(r) => r.item.id}
        contentContainerStyle={styles.list}
        stickySectionHeadersEnabled={false}
        ItemSeparatorComponent={RowSeparator}
        renderSectionHeader={({ section }) => (
          <View style={styles.header}>
            <Text style={styles.headerText}>{section.title}</Text>
            {section.key === 'recent' && section.data.length ? (
              <Text style={styles.clear} onPress={() => void write(clearHistory)}>
                Clear
              </Text>
            ) : null}
          </View>
        )}
        renderSectionFooter={({ section }) =>
          section.data.length ? null : <Text style={styles.empty}>{section.empty}</Text>
        }
        renderItem={({ item: r }) => (
          <ItemRow gameId={gameId} item={r.item} imagesEnabled={loaded.game.imagesEnabled} />
        )}
      />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  title: {
    fontFamily: fonts.headingBold,
    fontSize: 30,
    color: colors.headerText,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
  },
  list: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: space.xl,
    marginBottom: space.sm,
  },
  headerText: {
    fontFamily: fonts.heading,
    fontSize: 13,
    color: colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  clear: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.textMuted },
  empty: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textMuted,
    paddingVertical: space.sm,
  },
}));
