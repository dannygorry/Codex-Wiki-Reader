import type { Item } from '@codex/shared';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { LoadingView } from '../components/StateView';
import type { Db } from '../data/db';
import { getPrimePartChances, getPrimeRelicParts } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { colors, fonts, space } from '../theme';
import { rankPrimes, rankRelics, type RelicPick } from './mastery';
import { RelicRewards, relicStyles, VaultedBadge } from './relicViews';

const SHOWN = 15;

/** The relics that bring the most mastery per opening, given what is not mastered yet. */
export function RelicPlans({
  db,
  items,
  mastered,
}: {
  db: Db;
  items: Item[];
  mastered: ReadonlySet<string>;
}) {
  const [showVaulted, setShowVaulted] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const data = useQuery(`mastery-relics:${showVaulted}`, async () => ({
    chances: await getPrimePartChances(db, showVaulted),
    parts: await getPrimeRelicParts(db, showVaulted),
  }));
  const picks = useMemo(
    () =>
      data.status === 'ready'
        ? rankRelics(rankPrimes(items, data.data.chances, mastered), data.data.parts)
        : [],
    [items, data, mastered],
  );

  return (
    <View style={styles.wrap}>
      <Text style={styles.note}>
        The relics most likely to bring you mastery, from the Prime items you have not mastered.
        Each part counts for its share of the item's mastery points, times its Intact chance. Tap a
        relic to see everything it drops.
      </Text>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Include vaulted relics</Text>
        <Switch
          value={showVaulted}
          onValueChange={(v) => {
            setShowVaulted(v);
            setOpen(null);
          }}
          accessibilityLabel="Include vaulted relics"
          trackColor={{ true: colors.accent }}
        />
      </View>
      {data.status === 'loading' ? (
        <LoadingView />
      ) : data.status === 'error' ? (
        <Text style={styles.error}>Couldn't load relic data: {data.error.message}</Text>
      ) : picks.length === 0 ? (
        <Text style={styles.note}>
          No relic drops a part you still need.
          {showVaulted ? '' : ' Include vaulted relics to see older Prime items.'}
        </Text>
      ) : (
        picks
          .slice(0, SHOWN)
          .map((pick) => (
            <PickCard
              key={pick.relicId}
              pick={pick}
              db={db}
              expanded={open === pick.relicId}
              onToggle={() => setOpen(open === pick.relicId ? null : pick.relicId)}
            />
          ))
      )}
    </View>
  );
}

function PickCard({
  pick,
  db,
  expanded,
  onToggle,
}: {
  pick: RelicPick;
  db: Db;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <View style={relicStyles.card}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={relicStyles.row}
      >
        <View style={relicStyles.rowText}>
          <View style={relicStyles.nameRow}>
            <Text style={relicStyles.name}>{pick.name} Relic</Text>
            {pick.vaulted ? <VaultedBadge /> : null}
          </View>
          <Text style={relicStyles.meta} numberOfLines={2}>
            For {pick.items.join(', ')}
          </Text>
        </View>
        <View style={styles.score}>
          <Text style={relicStyles.chance}>{Math.round(pick.score).toLocaleString()}</Text>
          <Text style={styles.scoreLabel}>points per opening</Text>
        </View>
      </Pressable>
      {expanded ? <RelicRewards db={db} relicId={pick.relicId} refinement="intact" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  note: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.danger },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchLabel: { fontFamily: fonts.body, fontSize: 14, color: colors.text },
  score: { alignItems: 'flex-end' },
  scoreLabel: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted },
});
