import type { Refinement } from '@codex/shared';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LoadingView } from '../components/StateView';
import { Thumb } from '../components/Thumb';
import type { Db } from '../data/db';
import { findDropSources, getRelic } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { fonts, makeStyles, radius, space } from '../theme';
import { eraColor, splitRelicName } from './eras';
import { formatChance } from './relics';

export function VaultedBadge() {
  const styles = useStyles();
  return <Text style={styles.vaulted}>Vaulted</Text>;
}

/** On a vaulted relic that Varzia sells now, in place of the Vaulted badge. */
export function VarziaBadge() {
  const styles = useStyles();
  return <Text style={[styles.vaulted, styles.varzia]}>Varzia</Text>;
}

/** The Varzia badge when she sells the relic, else the Vaulted badge when it is vaulted. */
export function RelicBadge({ vaulted, varzia }: { vaulted: boolean; varzia: boolean }) {
  if (varzia) return <VarziaBadge />;
  return vaulted ? <VaultedBadge /> : null;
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

/** How many drop locations show before "Show all". */
const SOURCES_SHOWN = 4;

/**
 * Where a relic drops, best chance first. A vaulted relic no longer drops, so it says so
 * instead of showing an empty list.
 */
export function RelicDropSources({
  db,
  relicName,
  vaulted,
  varzia = false,
}: {
  db: Db;
  relicName: string;
  vaulted: boolean;
  /** Varzia sells it now. */
  varzia?: boolean;
}) {
  const styles = useStyles();
  const [all, setAll] = useState(false);
  const name = `${relicName} Relic`;
  const sources = useQuery(`relic-sources:${name}`, () => findDropSources(db, name));
  let body;
  if (sources.status === 'loading') body = <LoadingView />;
  else if (sources.status === 'error')
    body = <Text style={styles.meta}>Couldn't load where it drops: {sources.error.message}</Text>;
  else if (sources.data.length === 0)
    body = (
      <Text style={styles.meta}>
        {varzia
          ? "Vaulted, but Varzia sells it now at Maroo's Bazaar (Mars) for Aya."
          : vaulted
            ? 'Vaulted: it no longer drops in missions. Trade for it, or wait for Prime Resurgence.'
            : 'No drop locations in the data.'}
      </Text>
    );
  else {
    const shown = all ? sources.data : sources.data.slice(0, SOURCES_SHOWN);
    const more = sources.data.length - shown.length;
    body = (
      <>
        {shown.map((s, i) => (
          <View key={`${s.source}|${i}`} style={styles.rewardRow}>
            <Text style={styles.rewardName} numberOfLines={2}>
              {s.source}
            </Text>
            <Text style={styles.meta}>{s.chance === null ? '—' : formatChance(s.chance)}</Text>
          </View>
        ))}
        {more > 0 ? (
          <Pressable onPress={() => setAll(true)} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.more}>Show all {sources.data.length} places</Text>
          </Pressable>
        ) : null}
      </>
    );
  }
  return (
    <View style={styles.rewards}>
      <Text style={styles.sectionTitle}>Where to get it</Text>
      {body}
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
  varzia: { color: colors.accent, borderColor: colors.accent },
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
  sectionTitle: { fontFamily: fonts.heading, fontSize: 14, color: colors.text },
  more: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.accent },
}));
