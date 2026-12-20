import { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Switch, Text, View } from 'react-native';
import type { Item } from '@codex/shared';
import { Chips } from '../components/Chips';
import { SearchInput } from '../components/SearchField';
import { LoadingView } from '../components/StateView';
import { useGame } from '../data/BundleProvider';
import { listMastered, setMastered } from '../data/masteryStore';
import { getCategories } from '../data/repo';
import { getMasterableItems } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { colors, fonts, radius, space } from '../theme';
import { masteryPoints, progress } from './mastery';
import { RelicPlans } from './RelicPlans';
import { ToolButton } from './ToolButton';

type Tab = 'items' | 'relics';
const TABS: { id: Tab; label: string }[] = [
  { id: 'items', label: 'My items' },
  { id: 'relics', label: 'Relics to open' },
];

/** Tick what you have mastered, see what is left, and which relics to open next. */
export function MasteryScreen({ gameId }: { gameId: string }) {
  const loaded = useGame(gameId);
  const data = useQuery(loaded ? 'mastery-data' : null, async () => ({
    items: await getMasterableItems(loaded!.db),
    categories: (await getCategories(loaded!.db)).filter((c) => c.masterable),
  }));
  const [ids, setIds] = useState<string[] | null>(null);
  const [tab, setTab] = useState<Tab>('items');
  const [text, setText] = useState('');
  const [category, setCategory] = useState('all');
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void listMastered(gameId).then(setIds);
  }, [gameId]);

  const mastered = useMemo(() => new Set(ids ?? []), [ids]);
  const items = useMemo(() => (data.status === 'ready' ? data.data.items : []), [data]);
  const stats = useMemo(() => progress(items, mastered), [items, mastered]);
  const query = text.trim().toLowerCase();
  const shown = useMemo(
    () =>
      items.filter(
        (i) =>
          (category === 'all' || i.categoryId === category) &&
          (!query || i.name.toLowerCase().includes(query)),
      ),
    [items, category, query],
  );

  if (!loaded || data.status === 'loading' || !ids) return <LoadingView />;
  if (data.status === 'error') {
    return <Text style={styles.error}>Couldn't load items: {data.error.message}</Text>;
  }

  const change = async (itemIds: string[], value: boolean) => {
    setSaving(true);
    setFailed(false);
    try {
      setIds(await setMastered(gameId, itemIds, value));
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
      setConfirming(false);
    }
  };

  const inCategory = items.filter((i) => i.categoryId === category && !mastered.has(i.id));
  const categoryName = data.data.categories.find((c) => c.id === category)?.name;
  const chips = [
    { id: 'all', label: 'All' },
    ...data.data.categories.map((c) => ({ id: c.id, label: c.name })),
  ];

  const header = (
    <View style={styles.header}>
      <View style={styles.summary}>
        <Text style={styles.big}>
          {stats.done} of {stats.total} mastered
        </Text>
        <Text style={styles.note}>
          {stats.points.toLocaleString()} of {stats.totalPoints.toLocaleString()} mastery points
        </Text>
        <View style={styles.bar}>
          <View
            style={[
              styles.fill,
              { width: `${stats.totalPoints ? (stats.points / stats.totalPoints) * 100 : 0}%` },
            ]}
          />
        </View>
        <Text style={styles.note}>
          Covers Warframes, weapons and Archwing weapons only. Companions, Archwings, Necramechs and
          similar are not in the data.
        </Text>
      </View>
      <Chips chips={TABS} active={tab} onChange={(id) => setTab(id as Tab)} />
      {tab === 'relics' ? (
        <RelicPlans db={loaded.db} items={items} mastered={mastered} />
      ) : (
        <>
          <Text style={styles.heading}>Category</Text>
          <Chips
            chips={chips}
            active={category}
            onChange={(id) => {
              setCategory(id);
              setConfirming(false);
            }}
          />
          <SearchInput
            value={text}
            onChangeText={setText}
            onClear={() => setText('')}
            placeholder="Search items"
            accessibilityLabel="Search items"
          />
        </>
      )}
      {failed ? <Text style={styles.error}>Couldn't save. Try again.</Text> : null}
      {tab === 'items' && category !== 'all' && inCategory.length > 0 ? (
        confirming ? (
          <ToolButton
            label={`Confirm: mark ${inCategory.length} as mastered`}
            loading={saving}
            onPress={() =>
              void change(
                inCategory.map((i) => i.id),
                true,
              )
            }
          />
        ) : (
          <ToolButton
            label={`Mark all in ${categoryName ?? 'category'} as mastered`}
            onPress={() => setConfirming(true)}
          />
        )
      ) : null}
    </View>
  );

  return (
    <FlatList
      data={tab === 'items' ? shown : []}
      keyExtractor={(i) => i.id}
      ListHeaderComponent={header}
      ListEmptyComponent={
        tab === 'items' ? <Text style={styles.note}>No items match.</Text> : undefined
      }
      renderItem={({ item }) => (
        <ItemRow
          item={item}
          done={mastered.has(item.id)}
          disabled={saving}
          onChange={(v) => void change([item.id], v)}
        />
      )}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={20}
    />
  );
}

function ItemRow({
  item,
  done,
  disabled,
  onChange,
}: {
  item: Item;
  done: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.name} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.detail}>
          {item.type} · {masteryPoints(item.categoryId, item.maxRank).toLocaleString()} points
        </Text>
      </View>
      <Switch
        value={done}
        disabled={disabled}
        onValueChange={onChange}
        accessibilityLabel={`${item.name} mastered`}
        trackColor={{ true: colors.accent }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.sm },
  header: { gap: space.md, marginBottom: space.sm },
  summary: { gap: space.xs },
  big: { fontFamily: fonts.heading, fontSize: 22, color: colors.text },
  heading: { fontFamily: fonts.heading, fontSize: 13, color: colors.accent },
  note: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.danger, padding: space.lg },
  bar: {
    height: 8,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  fill: { height: 8, backgroundColor: colors.accent },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowText: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.heading, fontSize: 15, color: colors.text },
  detail: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
});
