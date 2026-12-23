import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChipMenu, Chips } from '../components/Chips';
import { fonts, makeStyles, radius, space } from '../theme';
import { FissureRow } from './LiveSections';
import { activeFissures, ERAS, type Fissure, type FissureKind } from './worldState';

/** Mission chips: every mission type, fast ones, then the types open right now. */
function missionChips(fissures: Fissure[]) {
  const types = [...new Set(fissures.map((f) => f.missionType))].sort();
  return [
    { id: 'all', label: 'All missions' },
    { id: 'fast', label: 'Fast missions' },
    ...types.map((t) => ({ id: t, label: t })),
  ];
}

const KINDS: { id: FissureKind; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'steel', label: 'Steel Path' },
  { id: 'storm', label: 'Void Storm' },
];

/**
 * Open fissures with Normal / Steel Path / Void Storm chips, and era and mission chips when
 * `filters` is set. Eras in `yourEras` (the eras of the best relics to open) are marked; Omnia
 * counts for all. Fast missions are Capture, Extermination, Rescue and Sabotage.
 */
export function FissureList({
  fissures,
  now,
  yourEras,
  limit,
  filters = false,
  initialEra = 'all',
}: {
  fissures: Fissure[];
  now: number;
  yourEras: ReadonlySet<string>;
  limit?: number;
  filters?: boolean;
  initialEra?: string;
}) {
  const styles = useStyles();
  const [kind, setKind] = useState<FissureKind>('normal');
  const [era, setEra] = useState(initialEra);
  const [mission, setMission] = useState('all');
  const ofKind = activeFissures(fissures, now, { kind });
  // An era chip shows where that era's relics can be opened: its own fissures and Omnia ones.
  const shown = activeFissures(ofKind, now, {
    kind,
    mission: mission === 'all' ? undefined : mission,
  }).filter((f) => era === 'all' || f.era === era || f.era === 'Omnia');
  const yours = (f: Fissure) => yourEras.has(f.era) || (f.era === 'Omnia' && yourEras.size > 0);
  return (
    <View style={styles.wrap}>
      <Chips chips={KINDS} active={kind} onChange={(id) => setKind(id as FissureKind)} />
      {filters ? (
        <>
          <ChipMenu
            label="Era"
            chips={[{ id: 'all', label: 'All eras' }, ...ERAS.map((e) => ({ id: e, label: e }))]}
            active={era}
            onChange={setEra}
          />
          <ChipMenu
            label="Mission"
            chips={missionChips(ofKind)}
            active={mission}
            onChange={setMission}
          />
        </>
      ) : null}
      <View style={styles.card}>
        {shown.length === 0 ? (
          <Text style={styles.empty}>
            {ofKind.length === 0
              ? 'No fissures of this kind are open right now.'
              : 'No open fissures match these filters.'}
          </Text>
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
