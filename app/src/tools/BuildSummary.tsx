import { StyleSheet, Text, View } from 'react-native';
import { fonts, makeStyles, radius, space } from '../theme';
import { capacity, moddedStats, type Build } from './modBuild';
import { formatStat } from './statFormat';
import type { Item } from '@codex/shared';

/** Capacity used against available, then the stats before and after the mods. */
export function BuildSummary({ item, build }: { item: Item; build: Build }) {
  const styles = useStyles();
  const cap = capacity(build);
  const { rows, text } = moddedStats(item.stats, build);
  const fill = cap.available > 0 ? Math.min(cap.used / cap.available, 1) : 1;
  return (
    <View style={styles.wrap}>
      <View style={styles.capRow}>
        <Text style={styles.heading}>Capacity</Text>
        <Text style={[styles.capText, cap.over && styles.over]}>
          {cap.used} / {cap.available}
        </Text>
      </View>
      <View
        style={styles.bar}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: cap.available, now: cap.used }}
      >
        <View style={[styles.fill, { width: `${fill * 100}%` }, cap.over && styles.fillOver]} />
      </View>
      {cap.over ? (
        <Text style={[styles.over, styles.warn]}>Over capacity by {cap.used - cap.available}</Text>
      ) : null}

      {rows.length ? (
        <View style={styles.table}>
          <View style={styles.row}>
            <Text style={[styles.label, styles.head]}>Stat</Text>
            <Text style={[styles.cell, styles.head]}>Base</Text>
            <Text style={[styles.cell, styles.head]}>Modded</Text>
          </View>
          {rows.map((r) => (
            <View key={r.label} style={styles.row}>
              <Text style={styles.label}>{r.label}</Text>
              <Text style={styles.cell}>{formatStat(r.base, r.unit)}</Text>
              <Text style={[styles.cell, r.modded !== r.base && styles.changed]}>
                {formatStat(r.modded, r.unit)}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.note}>This item has no stats to show.</Text>
      )}
      {text.length ? (
        <View style={styles.conditions}>
          <Text style={styles.heading}>Not counted above</Text>
          {text.map((line, i) => (
            <Text key={i} style={styles.note}>
              {line}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { gap: space.sm },
  heading: { fontFamily: fonts.heading, fontSize: 13, color: colors.accent },
  capRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  capText: { fontFamily: fonts.headingBold, fontSize: 18, color: colors.text },
  over: { color: colors.danger },
  warn: { fontFamily: fonts.bodyMedium, fontSize: 14 },
  bar: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceRaised, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: colors.progress },
  fillOver: { backgroundColor: colors.danger },
  table: {
    marginTop: space.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  label: { flex: 1.3, fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  cell: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.text,
    textAlign: 'right',
  },
  head: { fontFamily: fonts.heading, color: colors.text },
  changed: { color: colors.accent, fontFamily: fonts.bodyBold },
  conditions: { marginTop: space.md, gap: space.xs },
  note: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
}));
