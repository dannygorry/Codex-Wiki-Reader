import { useEffect, useMemo, useState } from 'react';
import { FlatList, Keyboard, Text, View } from 'react-native';
import { useBundles } from '../data/BundleProvider';
import {
  getCategories,
  type PageHit,
  searchItems,
  searchPages,
  type SearchHit,
} from '../data/repo';
import { useQuery } from '../data/useQuery';
import { pageHref } from '../navigation';
import { fonts, makeStyles, space } from '../theme';
import { ChipMenu } from './Chips';
import { ItemRow, RowSeparator } from './ItemRow';
import { SearchInput } from './SearchField';
import { Snippet } from './Snippet';
import { PressableLink } from './PressableLink';
import { LoadingView } from './StateView';
import { Thumb } from './Thumb';

interface GameInfo {
  gameId: string;
  gameName: string;
  imagesEnabled: boolean;
}

/** One result: an item, or a wiki page with no item (a resource, mission, enemy and so on). */
type Row = GameInfo & ({ kind: 'item'; hit: SearchHit } | { kind: 'page'; page: PageHit });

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
      const all: Row[] = [];
      for (const gameId of gameIds) {
        const loaded = bundles.games[gameId];
        if (!loaded) continue;
        const info = {
          gameId,
          gameName: loaded.game.name,
          imagesEnabled: loaded.game.imagesEnabled,
        };
        const hits = await searchItems(loaded.db, query, {
          categoryId: categoryId === 'all' ? null : categoryId,
          limit: 60,
        });
        all.push(...hits.map((hit) => ({ ...info, kind: 'item' as const, hit })));
        // Pages have no category, so a category filter shows items only.
        if (categoryId === 'all') {
          const pages = await searchPages(loaded.db, query, 30);
          all.push(...pages.map((page) => ({ ...info, kind: 'page' as const, page })));
        }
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
            <ChipMenu label="Category" chips={chips} active={categoryId} onChange={setCategoryId} />
          </View>
        ) : null}
      </View>
      <FlatList
        data={results.status === 'ready' ? results.data : []}
        keyExtractor={(r) =>
          `${r.gameId}|${r.kind}|${r.kind === 'item' ? r.hit.item.id : r.page.articleId}`
        }
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={Keyboard.dismiss}
        ItemSeparatorComponent={RowSeparator}
        renderItem={({ item: row }) =>
          row.kind === 'item' ? (
            <ItemRow
              gameId={row.gameId}
              item={row.hit.item}
              imagesEnabled={row.imagesEnabled}
              meta={
                singleGame
                  ? `${row.hit.categoryName} · ${row.hit.item.type}`
                  : `${row.gameName} · ${row.hit.categoryName}`
              }
              below={row.hit.snippet ? <Snippet text={row.hit.snippet} /> : null}
            />
          ) : (
            <PageRow row={row} page={row.page} />
          )
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            {!query
              ? 'Search names and article text, e.g. "Excalibur" or "slash dash".'
              : results.status === 'loading'
                ? ''
                : results.status === 'error'
                  ? `Search failed: ${results.error.message}`
                  : `Nothing found for "${query}".`}
          </Text>
        }
      />
    </View>
  );
}

/** A wiki page that is not an item, e.g. a resource. Opens the page in the app. */
function PageRow({ row, page }: { row: GameInfo; page: PageHit }) {
  const styles = useStyles();
  return (
    <PressableLink
      href={pageHref(row.gameId, page.articleId)}
      style={styles.row}
      pressedOpacity={0.6}
    >
      <Thumb
        name={page.title}
        imageUrl={page.imageUrl}
        size={52}
        imagesEnabled={row.imagesEnabled}
      />
      <View style={styles.rowText}>
        <Text style={styles.rowName} numberOfLines={1}>
          {page.title}
        </Text>
        <Text style={styles.rowMeta}>Wiki page</Text>
      </View>
    </PressableLink>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, gap: space.md },
  rowText: { flex: 1 },
  rowName: { fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  rowMeta: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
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
