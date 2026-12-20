import { useEffect, useMemo, useState } from 'react';
import { FlatList, Keyboard, Text, View } from 'react-native';
import { useBundles } from '../data/BundleProvider';
import { getCategories, searchItems, type SearchHit } from '../data/repo';
import { useQuery } from '../data/useQuery';
import { fonts, makeStyles, space } from '../theme';
import { Chips } from './Chips';
import { ItemRow, RowSeparator } from './ItemRow';
import { SearchInput } from './SearchField';
import { Snippet } from './Snippet';
import { LoadingView } from './StateView';

interface GameHit extends SearchHit {
  gameId: string;
  gameName: string;
  imagesEnabled: boolean;
}

/** Waits until typing pauses before searching. */
function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

/**
 * Full-text search over one game (with category filters) or over every
 * game's bundle at once (from Home).
 */
export function SearchView({
  gameIds,
  autoFocus = false,
}: {
  gameIds: string[];
  autoFocus?: boolean;
}) {
  const styles = useStyles();
  const bundles = useBundles();
  const [text, setText] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const query = useDebounced(text.trim(), 150);
  const singleGame = gameIds.length === 1 ? gameIds[0]! : null;
  const ready = bundles.status === 'ready';

  const categories = useQuery(ready && singleGame ? `search-cats:${singleGame}` : null, async () =>
    bundles.status === 'ready' ? getCategories(bundles.games[singleGame!]!.db) : [],
  );

  const results = useQuery(
    ready ? `search:${gameIds.join(',')}:${categoryId}:${query}` : null,
    async () => {
      if (bundles.status !== 'ready' || !query) return [];
      const all: GameHit[] = [];
      for (const gameId of gameIds) {
        const loaded = bundles.games[gameId];
        if (!loaded) continue;
        const hits = await searchItems(loaded.db, query, {
          categoryId: categoryId === 'all' ? null : categoryId,
          limit: 60,
        });
        all.push(
          ...hits.map((h) => ({
            ...h,
            gameId,
            gameName: loaded.game.name,
            imagesEnabled: loaded.game.imagesEnabled,
          })),
        );
      }
      return all;
    },
  );

  const chips = useMemo(
    () =>
      categories.status === 'ready'
        ? [
            { id: 'all', label: 'All' },
            ...categories.data.map((c) => ({ id: c.id, label: c.name })),
          ]
        : [],
    [categories],
  );

  if (!ready) return <LoadingView />;

  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <SearchInput
          value={text}
          onChangeText={setText}
          onClear={() => setText('')}
          placeholder={
            singleGame ? `Search ${bundles.games[singleGame]?.game.name ?? ''}` : 'Search all wikis'
          }
          autoFocus={autoFocus}
        />
        {chips.length ? (
          <View style={styles.chips}>
            <Chips chips={chips} active={categoryId} onChange={setCategoryId} />
          </View>
        ) : null}
      </View>
      <FlatList
        data={results.status === 'ready' ? results.data : []}
        keyExtractor={(h) => `${h.gameId}|${h.item.id}`}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={Keyboard.dismiss}
        ItemSeparatorComponent={RowSeparator}
        renderItem={({ item: hit }) => (
          <ItemRow
            gameId={hit.gameId}
            item={hit.item}
            imagesEnabled={hit.imagesEnabled}
            meta={
              singleGame
                ? `${hit.categoryName} · ${hit.item.type}`
                : `${hit.gameName} · ${hit.categoryName}`
            }
            below={hit.snippet ? <Snippet text={hit.snippet} /> : null}
          />
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {!query
              ? 'Search names and article text, e.g. "Excalibur" or "slash dash".'
              : results.status === 'loading'
                ? ''
                : `Nothing found for "${query}".`}
          </Text>
        }
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  top: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xs },
  chips: { marginTop: space.sm },
  list: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  empty: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: space.xl,
  },
}));
