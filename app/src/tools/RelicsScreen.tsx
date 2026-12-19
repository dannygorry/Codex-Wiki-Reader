import type { Refinement } from '@codex/shared';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Chips } from '../components/Chips';
import { SearchInput } from '../components/SearchField';
import { LoadingView } from '../components/StateView';
import { useGame } from '../data/BundleProvider';
import type { Db } from '../data/db';
import { findRelicsForPart, getRelic } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { colors, fonts, radius, space } from '../theme';
import { formatChance, REFINEMENTS, refinementLabel, type RelicHit } from './relics';

const REFINEMENT_CHIPS = REFINEMENTS.map((r) => ({ id: r, label: refinementLabel(r) }));

/** Finds the relics that drop a Prime part, at a chosen refinement. */
export function RelicsScreen({ gameId }: { gameId: string }) {
  const loaded = useGame(gameId);
  const [text, setText] = useState('');
  const [refinement, setRefinement] = useState<Refinement>('intact');
  const [open, setOpen] = useState<string | null>(null);
  const query = text.trim();
  const hits = useQuery(loaded && query ? `relic-hits:${query}:${refinement}` : null, () =>
    findRelicsForPart(loaded!.db, query, refinement),
  );
  if (!loaded) return <LoadingView />;

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <SearchInput
        value={text}
        onChangeText={(t) => {
          setText(t);
          setOpen(null);
        }}
        onClear={() => setText('')}
        placeholder="Search a Prime item or part, e.g. Braton Prime"
        accessibilityLabel="Search relics by part"
      />
      <Chips
        chips={REFINEMENT_CHIPS}
        active={refinement}
        onChange={(id) => setRefinement(id as Refinement)}
      />
      {!query ? (
        <Text style={styles.hint}>
          Type a part name to see every relic that drops it, and how likely it is at the chosen
          refinement.
        </Text>
      ) : hits.status === 'loading' ? (
        <LoadingView />
      ) : hits.status === 'error' ? (
        <Text style={styles.hint}>Search failed: {hits.error.message}</Text>
      ) : hits.data.length === 0 ? (
        <Text style={styles.hint}>No relic drops this part.</Text>
      ) : (
        hits.data.map((hit) => {
          const key = `${hit.relicId}|${hit.itemName}`;
          return (
            <HitRow
              key={key}
              hit={hit}
              expanded={open === key}
              onToggle={() => setOpen(open === key ? null : key)}
              db={loaded.db}
              refinement={refinement}
            />
          );
        })
      )}
    </ScrollView>
  );
}

function HitRow({
  hit,
  expanded,
  onToggle,
  db,
  refinement,
}: {
  hit: RelicHit;
  expanded: boolean;
  onToggle: () => void;
  db: Db;
  refinement: Refinement;
}) {
  return (
    <View style={styles.card}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={styles.hitRow}
      >
        <View style={styles.hitText}>
          <View style={styles.nameRow}>
            <Text style={styles.relicName}>{hit.name} Relic</Text>
            {hit.vaulted ? <Text style={styles.vaulted}>Vaulted</Text> : null}
          </View>
          <Text style={styles.meta} numberOfLines={1}>
            {hit.itemName} · {hit.rarity}
          </Text>
        </View>
        <Text style={styles.chance}>{formatChance(hit.chance)}</Text>
      </Pressable>
      {expanded ? <RelicRewards db={db} relicId={hit.relicId} refinement={refinement} /> : null}
    </View>
  );
}

/** All the rewards of one relic at one refinement. */
export function RelicRewards({
  db,
  relicId,
  refinement,
}: {
  db: Db;
  relicId: string;
  refinement: Refinement;
}) {
  const relic = useQuery(`relic:${relicId}:${refinement}`, () => getRelic(db, relicId, refinement));
  if (relic.status === 'loading') return <LoadingView />;
  if (relic.status === 'error' || !relic.data)
    return <Text style={styles.hint}>Couldn't load this relic.</Text>;
  return (
    <View style={styles.rewards}>
      {relic.data.rewards.map((r) => (
        <View key={r.itemName} style={styles.rewardRow}>
          <Text style={styles.rewardName} numberOfLines={1}>
            {r.itemName}
          </Text>
          <Text style={styles.meta}>
            {r.rarity} · {formatChance(r.chance)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xl * 2 },
  hint: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted, textAlign: 'center' },
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  hitRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  hitText: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  relicName: { fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  vaulted: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    color: colors.danger,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  chance: { fontFamily: fonts.headingBold, fontSize: 16, color: colors.accent },
  rewards: {
    paddingHorizontal: space.md,
    paddingBottom: space.md,
    gap: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: space.md,
  },
  rewardRow: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  rewardName: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.text },
});
