import { useState } from 'react';
import { Text, View } from 'react-native';
import { FoldingSection } from '../components/FoldingSection';
import { SearchInput } from '../components/SearchField';
import { useDebounced } from '../components/useDebounced';
import type { Db } from '../data/db';
import { ownedIds, type OwnedRelics } from '../data/ownedStore';
import { searchRelics } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { fonts, makeStyles, space } from '../theme';
import { OwnedStepper } from './OwnedStepper';
import { EraEmblem, RelicBadge } from './relicViews';

/** Every relic the player has a count for, and a search to add any relic. */
export function MyRelics({
  db,
  owned,
  set,
}: {
  db: Db;
  owned: OwnedRelics;
  set: (relicId: string, count: number) => void;
}) {
  const styles = useStyles();
  const [text, setText] = useState('');
  const query = useDebounced(text.trim(), 250);
  const found = useQuery(query ? `relic-search:${query.toLowerCase()}` : null, () =>
    searchRelics(db, query),
  );
  const ids = ownedIds(owned);

  return (
    <FoldingSection title={`My relics (${ids.length})`}>
      <View style={styles.wrap}>
        {ids.length === 0 ? (
          <Text style={styles.note}>No relics added yet. Search to add one.</Text>
        ) : (
          ids.map((id) => (
            <View key={id} style={styles.row}>
              <EraEmblem relicName={id} />
              <Text style={styles.name} numberOfLines={1}>
                {id}
              </Text>
              <OwnedStepper
                name={`${id} Relic`}
                count={owned[id] ?? 0}
                onChange={(n) => set(id, n)}
              />
            </View>
          ))
        )}
        <SearchInput
          value={text}
          onChangeText={setText}
          onClear={() => setText('')}
          placeholder="Add a relic"
          accessibilityLabel="Add a relic"
        />
        {text.trim() && query && found.status === 'ready' ? (
          found.data.length === 0 ? (
            <Text style={styles.note}>No relic matches “{query}”.</Text>
          ) : (
            found.data.map((relic) => (
              <View key={relic.id} style={styles.row}>
                <EraEmblem relicName={relic.name} />
                <View style={styles.nameBlock}>
                  <Text style={styles.name} numberOfLines={1}>
                    {relic.name}
                  </Text>
                  <RelicBadge vaulted={relic.vaulted} varzia={false} />
                </View>
                <OwnedStepper
                  name={`${relic.name} Relic`}
                  count={owned[relic.id] ?? 0}
                  onChange={(n) => set(relic.id, n)}
                />
              </View>
            ))
          )
        ) : null}
      </View>
    </FoldingSection>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { gap: space.md },
  note: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  nameBlock: { flex: 1, gap: 2, alignItems: 'flex-start' },
  name: { flex: 1, fontFamily: fonts.heading, fontSize: 15, color: colors.text },
}));
