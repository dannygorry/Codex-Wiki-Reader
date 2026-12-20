import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SearchInput } from '../components/SearchField';
import { LoadingView } from '../components/StateView';
import { useGame } from '../data/BundleProvider';
import type { Db } from '../data/db';
import { findLinkTarget } from '../data/repo';
import { findDropSources, searchFarmable } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { itemHref, pageHref } from '../navigation';
import { fonts, makeStyles, radius, space } from '../theme';
import { formatChance } from './relics';

/** Where a mod or resource drops, best chance first. */
export function FarmScreen({ gameId }: { gameId: string }) {
  const styles = useStyles();
  const loaded = useGame(gameId);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const query = text.trim();
  const names = useQuery(loaded && query ? `farm-names:${query}` : null, () =>
    searchFarmable(loaded!.db, query, 15),
  );
  if (!loaded) return <LoadingView />;

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <SearchInput
        value={text}
        onChangeText={(t) => {
          setText(t);
          setPicked(null);
        }}
        onClear={() => {
          setText('');
          setPicked(null);
        }}
        placeholder="Search a mod or resource, e.g. Serration or Ferrite"
        accessibilityLabel="Search what to farm"
      />
      {picked ? (
        <Sources db={loaded.db} gameId={gameId} name={picked} />
      ) : !query ? (
        <Text style={styles.hint}>Search a mod or resource to see where it drops.</Text>
      ) : names.status === 'loading' ? (
        <LoadingView />
      ) : names.status === 'error' ? (
        <Text style={styles.hint}>Search failed: {names.error.message}</Text>
      ) : names.data.length === 0 ? (
        <Text style={styles.hint}>Nothing found for "{query}".</Text>
      ) : (
        names.data.map((name) => (
          <Pressable
            key={name}
            onPress={() => setPicked(name)}
            accessibilityRole="button"
            style={styles.nameRow}
          >
            <Text style={styles.name}>{name}</Text>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

function Sources({ db, gameId, name }: { db: Db; gameId: string; name: string }) {
  const styles = useStyles();
  const router = useRouter();
  const data = useQuery(`farm-sources:${name}`, async () => ({
    sources: await findDropSources(db, name),
    page: await findLinkTarget(db, name),
  }));
  if (data.status === 'loading') return <LoadingView />;
  if (data.status === 'error')
    return <Text style={styles.hint}>Couldn't load drops: {data.error.message}</Text>;
  const { sources, page } = data.data;
  const openPage = () =>
    page &&
    router.push(page.itemId ? itemHref(gameId, page.itemId) : pageHref(gameId, page.articleId));

  return (
    <View style={styles.sources}>
      <Text style={styles.title}>{name}</Text>
      {sources.length === 0 ? (
        <Text style={styles.hint}>No drop data for this item.</Text>
      ) : (
        <View style={styles.card}>
          {sources.map((s, i) => (
            <View key={`${s.source}|${i}`} style={styles.sourceRow}>
              <View style={styles.sourceText}>
                <Text style={styles.source}>{s.source}</Text>
                {s.rarity ? <Text style={styles.meta}>{s.rarity}</Text> : null}
              </View>
              <Text style={styles.chance}>{s.chance === null ? '—' : formatChance(s.chance)}</Text>
            </View>
          ))}
        </View>
      )}
      {page ? (
        <Pressable onPress={openPage} accessibilityRole="link">
          <Text style={styles.link}>Open the wiki page for {name}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xl * 2 },
  hint: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted, textAlign: 'center' },
  nameRow: {
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  name: { fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  sources: { gap: space.md },
  title: { fontFamily: fonts.headingBold, fontSize: 22, color: colors.text },
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  sourceText: { flex: 1 },
  source: { fontFamily: fonts.body, fontSize: 14, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  chance: { fontFamily: fonts.headingBold, fontSize: 15, color: colors.accent },
  link: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.accent, textAlign: 'center' },
}));
