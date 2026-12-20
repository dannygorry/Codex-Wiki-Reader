import type { QuickFact } from '@codex/shared';
import { StyleSheet, Text, View } from 'react-native';
import { fonts, makeStyles, radius, space } from '../theme';

export function QuickFacts({ facts }: { facts: QuickFact[] }) {
  const styles = useStyles();
  if (!facts.length) return null;
  return (
    <View style={styles.grid}>
      {facts.map((f) => (
        <View key={f.label} style={styles.cell}>
          <Text style={styles.label}>{f.label}</Text>
          <Text style={styles.value}>{f.value}</Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingVertical: space.sm,
  },
  cell: { width: '50%', paddingHorizontal: space.md, paddingVertical: space.sm },
  label: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  value: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text, marginTop: 2 },
}));
