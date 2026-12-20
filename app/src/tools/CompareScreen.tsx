import type { Item } from '@codex/shared';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ItemPicker } from '../components/ItemPicker';
import { ItemRow } from '../components/ItemRow';
import { LoadingView } from '../components/StateView';
import { useGame } from '../data/BundleProvider';
import { getItem } from '../data/repo';
import { fonts, makeStyles, radius, space, useColors } from '../theme';
import { compareItems, type CompareRow } from './compare';
import { GEAR_CATEGORIES } from './itemKinds';

type Side = 'a' | 'b';

/** Two items side by side: pick each one, then read the stat table. */
export function CompareScreen({ gameId }: { gameId: string }) {
  const styles = useStyles();
  const colors = useColors();
  const loaded = useGame(gameId);
  const { a: presetId } = useLocalSearchParams<{ a?: string }>();
  const [items, setItems] = useState<Record<Side, Item | null>>({ a: null, b: null });

  // An item page opens the tool with its item already in slot A.
  useEffect(() => {
    if (!loaded || !presetId) return;
    void getItem(loaded.db, presetId).then((item) => {
      if (item) setItems((cur) => ({ ...cur, a: item }));
    });
  }, [loaded, presetId]);

  if (!loaded) return <LoadingView />;
  const { a, b } = items;
  const set = (side: Side, item: Item | null) => setItems((cur) => ({ ...cur, [side]: item }));

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Slot label="Item A" item={a} onChange={(i) => set('a', i)} {...loaded} gameId={gameId} />
      <Slot label="Item B" item={b} onChange={(i) => set('b', i)} {...loaded} gameId={gameId} />
      {a && b ? (
        <>
          <Pressable
            onPress={() => setItems({ a: b, b: a })}
            accessibilityRole="button"
            style={styles.swap}
          >
            <Ionicons name="swap-vertical" size={16} color={colors.accent} />
            <Text style={styles.swapText}>Swap</Text>
          </Pressable>
          <Table a={a} b={b} />
        </>
      ) : (
        <Text style={styles.hint}>Pick two items to compare their stats.</Text>
      )}
    </ScrollView>
  );
}

function Slot({
  label,
  item,
  onChange,
  db,
  game,
  gameId,
}: {
  label: string;
  item: Item | null;
  onChange: (item: Item | null) => void;
} & Pick<NonNullable<ReturnType<typeof useGame>>, 'db' | 'game'> & { gameId: string }) {
  const styles = useStyles();
  return (
    <View style={styles.slot}>
      <View style={styles.slotHeader}>
        <Text style={styles.slotLabel}>{label}</Text>
        {item ? (
          <Pressable onPress={() => onChange(null)} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.change}>Change</Text>
          </Pressable>
        ) : null}
      </View>
      {item ? (
        <ItemRow gameId={gameId} item={item} imagesEnabled={game.imagesEnabled} />
      ) : (
        <ItemPicker
          db={db}
          gameId={gameId}
          imagesEnabled={game.imagesEnabled}
          categoryIds={GEAR_CATEGORIES}
          placeholder={`Search for ${label}`}
          onPick={onChange}
        />
      )}
    </View>
  );
}

function Table({ a, b }: { a: Item; b: Item }) {
  const styles = useStyles();
  const rows = compareItems(a, b);
  if (!rows.length) return <Text style={styles.hint}>These items have no stats to compare.</Text>;
  return (
    <View style={styles.table}>
      <View style={styles.row}>
        <Text style={[styles.cellLabel, styles.head]} />
        <Text style={[styles.cell, styles.head]} numberOfLines={1}>
          {a.name}
        </Text>
        <Text style={[styles.cell, styles.head]} numberOfLines={1}>
          {b.name}
        </Text>
      </View>
      {rows.map((r) => (
        <Row key={r.label} row={r} />
      ))}
    </View>
  );
}

function Row({ row }: { row: CompareRow }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text style={styles.cellLabel}>{row.label}</Text>
      <Value text={row.a} best={row.better === 'a'} />
      <Value text={row.b} best={row.better === 'b'} />
    </View>
  );
}

function Value({ text, best }: { text: string | null; best: boolean }) {
  const styles = useStyles();
  return (
    <Text
      style={[styles.cell, best && styles.best, text === null && styles.missing]}
      accessibilityLabel={best && text ? `${text}, better` : (text ?? 'no value')}
    >
      {text ?? '—'}
    </Text>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xl * 2 },
  slot: {
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  slotHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.sm },
  slotLabel: { fontFamily: fonts.heading, fontSize: 13, color: colors.accent },
  change: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.textMuted },
  swap: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  swapText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.accent },
  hint: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted, textAlign: 'center' },
  table: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  cellLabel: { flex: 1.2, fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  cell: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.text,
    textAlign: 'right',
  },
  head: { fontFamily: fonts.heading, color: colors.text },
  best: { color: colors.accent, fontFamily: fonts.bodyBold },
  missing: { color: colors.textMuted },
}));
