import type { Item } from '@codex/shared';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SearchInput } from '../components/SearchField';
import type { Db } from '../data/db';
import { findModsFor } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { fonts, makeStyles, radius, space, useColors } from '../theme';
import { slotDrain, type BuildSlot } from './modBuild';
import { toModInfo, type ModInfo } from './modStats';

/** The polarities a slot can be given, in the order tapping the polarity button cycles them. */
const POLARITIES = [
  null,
  'madurai',
  'naramon',
  'vazarin',
  'zenurik',
  'unairu',
  'penjaga',
  'umbra',
  'any',
];

const polarityLabel = (p: string | null) => (p ? p.charAt(0).toUpperCase() + p.slice(1) : 'None');

/** One mod slot: its polarity, the mod in it with a rank stepper, and a picker for a mod. */
export function ModSlotRow({
  db,
  item,
  label,
  slot,
  aura = false,
  taken,
  onChange,
}: {
  db: Db;
  item: Item;
  label: string;
  slot: BuildSlot;
  aura?: boolean;
  /** Item ids of mods already in the build; a mod fits once. */
  taken: Set<string>;
  onChange: (slot: BuildSlot) => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const [picking, setPicking] = useState(false);
  const { mod, rank, slotPolarity } = slot;
  const cyclePolarity = () =>
    onChange({
      ...slot,
      slotPolarity: POLARITIES[(POLARITIES.indexOf(slotPolarity) + 1) % POLARITIES.length] ?? null,
    });

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.slotLabel}>{label}</Text>
        <Pressable
          onPress={cyclePolarity}
          accessibilityRole="button"
          accessibilityLabel={`${label} polarity: ${polarityLabel(slotPolarity)}. Tap to change.`}
          style={styles.polarity}
        >
          <Text style={styles.polarityText}>{polarityLabel(slotPolarity)}</Text>
        </Pressable>
        {mod ? (
          <View style={styles.modText}>
            <Text style={styles.modName} numberOfLines={1}>
              {mod.name}
            </Text>
            <Text style={styles.meta}>
              {mod.baseDrain < 0 ? 'Gives' : 'Uses'} {Math.abs(slotDrain(mod, rank, slotPolarity))}
            </Text>
          </View>
        ) : (
          <Pressable
            onPress={() => setPicking(!picking)}
            accessibilityRole="button"
            style={styles.modText}
          >
            <Text style={styles.empty}>{picking ? 'Cancel' : 'Add a mod'}</Text>
          </Pressable>
        )}
        {mod ? (
          <>
            <Stepper
              rank={rank}
              max={mod.fusionLimit}
              onChange={(r) => onChange({ ...slot, rank: r })}
            />
            <Pressable
              onPress={() => onChange({ ...slot, mod: null, rank: 0 })}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${mod.name}`}
            >
              <Ionicons name="close" size={18} color={colors.textMuted} />
            </Pressable>
          </>
        ) : null}
      </View>
      {picking && !mod ? (
        <ModPicker
          db={db}
          item={item}
          aura={aura}
          taken={taken}
          onPick={(picked) => {
            setPicking(false);
            onChange({ ...slot, mod: picked, rank: picked.fusionLimit });
          }}
        />
      ) : null}
    </View>
  );
}

function Stepper({
  rank,
  max,
  onChange,
}: {
  rank: number;
  max: number;
  onChange: (rank: number) => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const step = (delta: number) => onChange(Math.min(Math.max(rank + delta, 0), max));
  return (
    <View style={styles.stepper}>
      <Pressable
        onPress={() => step(-1)}
        disabled={rank <= 0}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Lower rank"
      >
        <Ionicons
          name="remove-circle-outline"
          size={22}
          color={rank <= 0 ? colors.border : colors.accent}
        />
      </Pressable>
      <Text style={styles.rank} accessibilityLabel={`Rank ${rank} of ${max}`}>
        {rank}/{max}
      </Text>
      <Pressable
        onPress={() => step(1)}
        disabled={rank >= max}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Raise rank"
      >
        <Ionicons
          name="add-circle-outline"
          size={22}
          color={rank >= max ? colors.border : colors.accent}
        />
      </Pressable>
    </View>
  );
}

function ModPicker({
  db,
  item,
  aura,
  taken,
  onPick,
}: {
  db: Db;
  item: Item;
  aura: boolean;
  taken: Set<string>;
  onPick: (mod: ModInfo) => void;
}) {
  const styles = useStyles();
  const [text, setText] = useState('');
  const query = text.trim();
  const found = useQuery(`mods-for:${item.id}:${aura}:${query}`, () =>
    findModsFor(db, item, query, 40, aura),
  );
  const mods =
    found.status === 'ready'
      ? found.data.map(toModInfo).filter((m): m is ModInfo => !!m && !taken.has(m.itemId))
      : [];
  return (
    <View style={styles.picker}>
      <SearchInput
        value={text}
        onChangeText={setText}
        onClear={() => setText('')}
        placeholder="Search mods that fit"
        accessibilityLabel="Search mods"
      />
      {found.status === 'ready' && mods.length === 0 ? (
        <Text style={styles.meta}>No mods found.</Text>
      ) : null}
      {mods.map((m) => (
        <Pressable
          key={m.itemId}
          onPress={() => onPick(m)}
          accessibilityRole="button"
          style={styles.pickRow}
        >
          <Text style={styles.modName} numberOfLines={1}>
            {m.name}
          </Text>
          <Text style={styles.meta}>
            {m.polarity || 'No polarity'} · {m.baseDrain < 0 ? 'gives' : 'drain'}{' '}
            {Math.abs(m.baseDrain)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: space.sm,
    gap: space.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  slotLabel: { width: 44, fontFamily: fonts.heading, fontSize: 12, color: colors.accent },
  polarity: {
    paddingHorizontal: space.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  polarityText: { fontFamily: fonts.bodyMedium, fontSize: 11, color: colors.textMuted },
  modText: { flex: 1 },
  modName: { fontFamily: fonts.heading, fontSize: 14, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  empty: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.textMuted },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rank: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.text,
    minWidth: 34,
    textAlign: 'center',
  },
  picker: { gap: space.sm },
  pickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.md,
    paddingVertical: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
}));
