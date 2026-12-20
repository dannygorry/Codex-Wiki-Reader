import type { Refinement } from '@codex/shared';
import { StyleSheet, Text, View } from 'react-native';
import { LoadingView } from '../components/StateView';
import { Thumb } from '../components/Thumb';
import type { Db } from '../data/db';
import { getRelic } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { colors, fonts, radius, space } from '../theme';
import { formatChance } from './relics';

export function VaultedBadge() {
  return <Text style={styles.vaulted}>Vaulted</Text>;
}

/**
 * All the rewards of one relic at one refinement. With `imageFor`, each reward shows the
 * picture of the item it is a part of (or its letter when there is none).
 */
export function RelicRewards({
  db,
  relicId,
  refinement,
  imageFor,
}: {
  db: Db;
  relicId: string;
  refinement: Refinement;
  imageFor?: (parentItemId: string | null) => string | null;
}) {
  const relic = useQuery(`relic:${relicId}:${refinement}`, () => getRelic(db, relicId, refinement));
  if (relic.status === 'loading') return <LoadingView />;
  if (relic.status === 'error' || !relic.data)
    return <Text style={styles.message}>Couldn't load this relic.</Text>;
  return (
    <View style={styles.rewards}>
      {relic.data.rewards.map((r) => (
        <View key={r.itemName} style={styles.rewardRow}>
          {imageFor ? (
            <Thumb name={r.itemName} imageUrl={imageFor(r.parentItemId)} size={32} />
          ) : null}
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

export const relicStyles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  rowText: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  chance: { fontFamily: fonts.headingBold, fontSize: 16, color: colors.accent },
  hint: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted, textAlign: 'center' },
});

const styles = StyleSheet.create({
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
  message: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted, padding: space.md },
  rewards: {
    paddingHorizontal: space.md,
    paddingBottom: space.md,
    paddingTop: space.md,
    gap: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  rewardName: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
});
