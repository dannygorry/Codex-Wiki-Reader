import type { Refinement } from '@codex/shared';
import { StyleSheet, Text, View } from 'react-native';
import { LoadingView } from '../components/StateView';
import { Thumb } from '../components/Thumb';
import type { Db } from '../data/db';
import { getRelic } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { fonts, makeStyles, radius, space } from '../theme';
import { eraColor, splitRelicName } from './eras';
import { formatChance } from './relics';

export function VaultedBadge() {
  const styles = useStyles();
  return <Text style={styles.vaulted}>Vaulted</Text>;
}

/** A round badge in the era's colour with the relic's code, e.g. "Meso" over "Y2". */
export function EraEmblem({ relicName, size = 52 }: { relicName: string; size?: number }) {
  const styles = useStyles();
  const { era, code } = splitRelicName(relicName);
  const tint = eraColor(era);
  return (
    <View
      style={[
        styles.emblem,
        { width: size, height: size, borderRadius: size / 2, borderColor: tint },
      ]}
    >
      <Text style={[styles.emblemEra, { color: tint }]}>{era}</Text>
      <Text style={styles.emblemCode}>{code}</Text>
    </View>
  );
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
  const styles = useStyles();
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

export const useRelicStyles = makeStyles((colors) => ({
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
}));

const useStyles = makeStyles((colors) => ({
  emblem: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  emblemEra: { fontFamily: fonts.heading, fontSize: 10 },
  emblemCode: { fontFamily: fonts.headingBold, fontSize: 16, color: colors.text },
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
}));
