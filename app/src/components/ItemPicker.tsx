import type { Item } from '@codex/shared';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { findItemsByName } from '../data/toolsRepo';
import type { Db } from '../data/db';
import { useQuery } from '../data/useQuery';
import { fonts, makeStyles, space } from '../theme';
import { ItemRow, RowSeparator } from './ItemRow';
import { SearchInput } from './SearchField';

/**
 * A search box with a short list of matching items, for choosing an item in a tool.
 * Searches names only (a plain query, so it works on every platform).
 */
export function ItemPicker({
  db,
  gameId,
  imagesEnabled = true,
  categoryIds,
  primeOnly = false,
  placeholder = 'Search items',
  onPick,
}: {
  db: Db;
  gameId: string;
  imagesEnabled?: boolean;
  categoryIds?: string[];
  /** Only Prime items. */
  primeOnly?: boolean;
  placeholder?: string;
  onPick: (item: Item) => void;
}) {
  const styles = useStyles();
  const [text, setText] = useState('');
  const query = text.trim();
  const results = useQuery(
    query ? `pick:${gameId}:${categoryIds?.join(',') ?? ''}:${primeOnly}:${query}` : null,
    () => findItemsByName(db, query, 8, categoryIds, primeOnly),
  );
  const items = query && results.status === 'ready' ? results.data : [];
  return (
    <View>
      <SearchInput
        value={text}
        onChangeText={setText}
        onClear={() => setText('')}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
      />
      {items.map((item, i) => (
        <View key={item.id}>
          {i > 0 ? <RowSeparator /> : null}
          <ItemRow
            gameId={gameId}
            item={item}
            imagesEnabled={imagesEnabled}
            onPress={(picked) => {
              setText('');
              onPick(picked);
            }}
          />
        </View>
      ))}
      {query && results.status === 'ready' && !items.length ? (
        <Text style={styles.empty}>No items match "{query}".</Text>
      ) : null}
      {results.status === 'error' ? (
        <Text style={styles.empty}>Search failed: {results.error.message}</Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  empty: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textMuted,
    marginTop: space.md,
  },
}));
