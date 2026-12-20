import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Chips } from '../components/Chips';
import { fonts, makeStyles, radius, space } from '../theme';
import { FissureRow } from './LiveSections';
import { activeFissures, ERAS, type Fissure, type FissureKind } from './worldState';

const KINDS: { id: FissureKind; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'steel', label: 'Steel Path' },
  { id: 'storm', label: 'Void Storm' },
];

/**
 * Open fissures with Normal / Steel Path / Void Storm chips, and era chips when `eraChips` is set.
 * Eras in `yourEras` (the eras of the best relics to open) are marked; Omnia counts for all.
 */
export function FissureList({
  fissures,
  now,
  yourEras,
  limit,
  eraChips = false,
  initialEra = 'all',
}: {
  fissures: Fissure[];
  now: number;
  yourEras: ReadonlySet<string>;
  limit?: number;
  eraChips?: boolean;
  initialEra?: string;
}) {
  const styles = useStyles();
  const [kind, setKind] = useState<FissureKind>('normal');
  const [era, setEra] = useState(initialEra);
  // An era chip shows where that era's relics can be opened: its own fissures and Omnia ones.
  const shown = activeFissures(fissures, now, { kind }).filter(
    (f) => era === 'all' || f.era === era || f.era === 'Omnia',
  );
  const yours = (f: Fissure) => yourEras.has(f.era) || (f.era === 'Omnia' && yourEras.size > 0);
  return (
    <View style={styles.wrap}>
      <Chips chips={KINDS} active={kind} onChange={(id) => setKind(id as FissureKind)} />
      {eraChips ? (
        <Chips
          chips={[{ id: 'all', label: 'All eras' }, ...ERAS.map((e) => ({ id: e, label: e }))]}
          active={era}
          onChange={setEra}
        />
      ) : null}
      <View style={styles.card}>
        {shown.length === 0 ? (
          <Text style={styles.empty}>No fissures of this kind are open right now.</Text>
        ) : (
          shown
            .slice(0, limit)
            .map((f) => <FissureRow key={f.id} fissure={f} now={now} yours={yours(f)} />)
        )}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { gap: space.sm },
  card: {
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  empty: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textMuted,
    paddingVertical: space.md,
  },
}));
