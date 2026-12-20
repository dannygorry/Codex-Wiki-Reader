import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, makeStyles, radius, space, useColors } from '../theme';
import { eraColor } from '../tools/eras';
import type { WorldStateView } from './useWorldState';
import {
  currentCycle,
  formatCountdown,
  type Cycle,
  type Fissure,
  type Sortie,
  type VoidTrader,
} from './worldState';

const clock = (t: number) =>
  new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Where the live data came from and how old it is, with a refresh button. */
export function LiveStatus({ live, onRefresh }: { live: WorldStateView; onRefresh: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const line =
    live.status === 'offline' && live.fetchedAt
      ? `Offline. Showing data from ${clock(live.fetchedAt)}`
      : live.status === 'error'
        ? 'Connect to the internet to see fissures, Baro, cycles and the sortie.'
        : live.fetchedAt
          ? `Updated ${clock(live.fetchedAt)}`
          : 'Getting the live world state…';
  const warn = live.status === 'offline' || live.status === 'error';
  return (
    <View style={styles.status}>
      <Text style={[styles.statusText, warn && styles.statusWarn]}>{line}</Text>
      {live.refreshing ? (
        <ActivityIndicator size="small" color={colors.accent} />
      ) : (
        <Pressable
          onPress={onRefresh}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={live.status === 'error' ? 'Try again' : 'Refresh live data'}
          style={styles.refresh}
        >
          {live.status === 'error' ? <Text style={styles.retry}>Try again</Text> : null}
          <Ionicons name="refresh" size={18} color={colors.accent} />
        </Pressable>
      )}
    </View>
  );
}

/** One line per open world: its state and the time until it changes. */
export function CyclesCard({ cycles, now }: { cycles: Cycle[]; now: number }) {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      {cycles
        .map((raw) => currentCycle(raw, now))
        .map((c) => (
          <View key={c.id} style={styles.cycleRow}>
            <Text style={styles.cycleName}>{c.name}</Text>
            <Text style={styles.cycleState}>{capital(c.state)}</Text>
            <Text style={styles.time}>
              {c.expiry > now ? formatCountdown(c.expiry - now) : 'changing'}
            </Text>
          </View>
        ))}
    </View>
  );
}

/** A small pill in the era's colour. */
export function EraPill({ era }: { era: string }) {
  const styles = useStyles();
  const tint = eraColor(era);
  return (
    <View style={[styles.pill, { borderColor: tint }]}>
      <Text style={[styles.pillText, { color: tint }]}>{era}</Text>
    </View>
  );
}

export function FissureRow({
  fissure,
  now,
  yours,
}: {
  fissure: Fissure;
  now: number;
  yours: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={styles.fissure}>
      <EraPill era={fissure.era} />
      <View style={styles.fissureText}>
        <Text style={styles.mission} numberOfLines={1}>
          {fissure.missionType}
          {fissure.enemy ? <Text style={styles.enemy}> {fissure.enemy}</Text> : null}
        </Text>
        <Text style={styles.node} numberOfLines={1}>
          {fissure.node}
        </Text>
      </View>
      <View style={styles.fissureEnd}>
        <Text style={styles.time}>{formatCountdown(fissure.expiry - now)}</Text>
        {yours ? <Text style={styles.yours}>Your relics</Text> : null}
      </View>
    </View>
  );
}

/** The day's sortie: boss, time left and the three missions; tap a mission for its modifier. */
export function SortieCard({ sortie, now }: { sortie: Sortie; now: number }) {
  const styles = useStyles();
  const [open, setOpen] = useState<number | null>(null);
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>
          {sortie.boss}
          <Text style={styles.enemy}> {sortie.faction}</Text>
        </Text>
        <Text style={styles.time}>{formatCountdown(sortie.expiry - now)}</Text>
      </View>
      {sortie.missions.map((m, i) => (
        <Pressable
          key={`${m.node}-${i}`}
          onPress={() => setOpen(open === i ? null : i)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open === i }}
          style={styles.sortieRow}
        >
          <Text style={styles.step}>{i + 1}</Text>
          <View style={styles.fissureText}>
            <Text style={styles.mission}>
              {m.missionType}
              <Text style={styles.enemy}> {m.node}</Text>
            </Text>
            <Text style={styles.modifier}>{m.modifier}</Text>
            {open === i && m.modifierDescription ? (
              <Text style={styles.description}>{m.modifierDescription}</Text>
            ) : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** Baro Ki'Teer: when and where he arrives, or what he sells while he is here. */
export function BaroCard({ trader, now }: { trader: VoidTrader; now: number }) {
  const styles = useStyles();
  const here = trader.activation <= now && now < trader.expiry;
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>Baro Ki'Teer</Text>
        <Text style={styles.time}>
          {here
            ? `leaves in ${formatCountdown(trader.expiry - now)}`
            : `in ${formatCountdown(trader.activation - now)}`}
        </Text>
      </View>
      <Text style={styles.node}>
        {here ? `At ${trader.location}` : `Arrives at ${trader.location}`}
      </Text>
      {here && trader.inventory.length ? (
        <View style={styles.baroList}>
          {trader.inventory.map((i) => (
            <View key={i.item} style={styles.baroRow}>
              <Text style={styles.baroItem} numberOfLines={1}>
                {i.item}
              </Text>
              <Text style={styles.price}>
                {i.ducats.toLocaleString()} ducats, {i.credits.toLocaleString()} cr
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  status: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 24 },
  statusText: { flex: 1, fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  statusWarn: { color: colors.danger },
  refresh: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  retry: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.accent },
  card: {
    padding: space.md,
    gap: space.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  cardHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  cardTitle: { fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  cycleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  cycleName: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.textMuted },
  cycleState: { fontFamily: fonts.heading, fontSize: 14, color: colors.text, minWidth: 64 },
  time: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.timer,
    minWidth: 64,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  pill: {
    width: 64,
    paddingVertical: 3,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
  },
  pillText: { fontFamily: fonts.heading, fontSize: 12 },
  fissure: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
  },
  fissureText: { flex: 1, gap: 1 },
  fissureEnd: { alignItems: 'flex-end', gap: 2 },
  mission: { fontFamily: fonts.heading, fontSize: 14, color: colors.text },
  enemy: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  node: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  yours: { fontFamily: fonts.bodyMedium, fontSize: 11, color: colors.accent },
  sortieRow: { flexDirection: 'row', gap: space.md, paddingVertical: space.xs },
  step: { fontFamily: fonts.headingBold, fontSize: 14, color: colors.textMuted, width: 14 },
  modifier: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  description: { fontFamily: fonts.body, fontSize: 13, color: colors.text, marginTop: 2 },
  baroList: { gap: space.xs, marginTop: space.xs },
  baroRow: { flexDirection: 'row', gap: space.md },
  baroItem: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.text },
  price: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
}));
