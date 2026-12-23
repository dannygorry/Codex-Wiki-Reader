import { Ionicons } from '@expo/vector-icons';
import type { Item } from '@codex/shared';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ChipMenu } from '../components/Chips';
import { SearchInput } from '../components/SearchField';
import { LoadingView } from '../components/StateView';
import { Thumb } from '../components/Thumb';
import { useGame } from '../data/BundleProvider';
import { listMastered, setMastered } from '../data/masteryStore';
import { getCategories } from '../data/repo';
import { getMasterableItems } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { itemHref } from '../navigation';
import { fonts, makeStyles, radius, space, useColors } from '../theme';
import { masteryPoints, progress } from './mastery';
import { RelicPlans } from './RelicPlans';
import { ToolButton } from './ToolButton';

type Tab = 'items' | 'relics';
const TABS: { id: Tab; label: string }[] = [
  { id: 'items', label: 'My items' },
  { id: 'relics', label: 'Relics to open' },
];
const COLUMNS = 3;

/** Tick what you have mastered, see what is left, and which relics to open next. */
/** How far down the list, in points, before the "Back to top" button shows. */
const SHOW_TOP_AFTER = 800;

export function MasteryScreen({ gameId }: { gameId: string }) {
  const styles = useStyles();
  const colors = useColors();
  const list = useRef<FlatList<Item>>(null);
  const [showTop, setShowTop] = useState(false);
  const router = useRouter();
  const loaded = useGame(gameId);
  const { width } = useWindowDimensions();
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

  const countIn = (id: string) => {
    const own = id === 'all' ? items : items.filter((i) => i.categoryId === id);
    return `${own.filter((i) => mastered.has(i.id)).length}/${own.length}`;
  };
  const chips = [
    { id: 'all', label: `All ${countIn('all')}` },
    ...data.data.categories.map((c) => ({ id: c.id, label: `${c.name} ${countIn(c.id)}` })),
  ];
  const inCategory = items.filter((i) => i.categoryId === category && !mastered.has(i.id));
  const categoryName = data.data.categories.find((c) => c.id === category)?.name;
  const left = stats.totalPoints - stats.points;
  const percent = stats.totalPoints ? (stats.points / stats.totalPoints) * 100 : 0;
  const tileWidth = (Math.min(width, 720) - space.lg * 2 - space.sm * (COLUMNS - 1)) / COLUMNS;

  const header = (
    <View style={styles.header}>
      <View style={styles.summary}>
        <View style={styles.summaryTop}>
          <Text style={styles.big}>
            {stats.done}
            <Text style={styles.bigOf}> / {stats.total} mastered</Text>
          </Text>
          <Text style={styles.percent}>
            {percent < 10 ? Math.floor(percent * 10) / 10 : Math.floor(percent)}%
          </Text>
        </View>
        <View style={styles.bar}>
          <View style={[styles.fill, { width: `${percent}%` }]} />
        </View>
        <Text style={styles.note}>
          {left > 0
            ? `${left.toLocaleString()} mastery points still to earn.`
            : 'Everything here is mastered.'}{' '}
          Star Chart nodes and Intrinsics are not counted.
        </Text>
      </View>
      <Segmented tabs={TABS} active={tab} onChange={setTab} />
      {tab === 'relics' ? (
        <RelicPlans
          db={loaded.db}
          items={items}
          mastered={mastered}
          imagesEnabled={loaded.game.imagesEnabled}
        />
      ) : (
        <>
          <SearchInput
            value={text}
            onChangeText={setText}
            onClear={() => setText('')}
            placeholder="Search items"
            accessibilityLabel="Search items"
          />
          <ChipMenu
            label="Category"
            chips={chips}
            active={category}
            onChange={(id) => {
              setCategory(id);
              setConfirming(false);
            }}
          />
          <Text style={styles.note}>
            Tap an item to mark it mastered. Press and hold to open its page.
          </Text>
          {failed ? <Text style={styles.error}>Couldn't save. Try again.</Text> : null}
          {category !== 'all' && inCategory.length > 0 ? (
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
                label={`Mark all ${categoryName ?? 'items'} as mastered`}
                onPress={() => setConfirming(true)}
              />
            )
          ) : null}
        </>
      )}
    </View>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        ref={list}
        onScroll={(e) => setShowTop(e.nativeEvent.contentOffset.y > SHOW_TOP_AFTER)}
        scrollEventThrottle={100}
        data={tab === 'items' ? shown : []}
        keyExtractor={(i) => i.id}
        numColumns={COLUMNS}
        columnWrapperStyle={styles.columns}
        ListHeaderComponent={header}
        ListEmptyComponent={
          tab === 'items' ? <Text style={styles.note}>No items match.</Text> : undefined
        }
        renderItem={({ item }) => (
          <ItemTile
            item={item}
            width={tileWidth}
            done={mastered.has(item.id)}
            disabled={saving}
            imagesEnabled={loaded.game.imagesEnabled}
            onToggle={() => void change([item.id], !mastered.has(item.id))}
            onOpen={() => router.push(itemHref(gameId, item.id))}
          />
        )}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={18}
      />
      {showTop ? (
        <Pressable
          onPress={() => list.current?.scrollToOffset({ offset: 0, animated: true })}
          style={({ pressed }) => [styles.topButton, pressed && styles.tilePressed]}
          accessibilityRole="button"
          accessibilityLabel="Back to top"
        >
          <Ionicons name="arrow-up" size={16} color={colors.background} />
          <Text style={styles.topLabel}>Back to top</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Segmented<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: T; label: string }[];
  active: T;
  onChange: (id: T) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.segmented} accessibilityRole="tablist">
      {tabs.map((t) => {
        const selected = t.id === active;
        return (
          <Pressable
            key={t.id}
            onPress={() => onChange(t.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.segment, selected && styles.segmentOn]}
          >
            <Text style={[styles.segmentLabel, selected && styles.segmentLabelOn]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * A picture tile: dimmed until mastered, then lit with a check. Tapping toggles it; pressing and
 * holding opens the item's page.
 */
function ItemTile({
  item,
  width,
  done,
  disabled,
  imagesEnabled,
  onToggle,
  onOpen,
}: {
  item: Item;
  width: number;
  done: boolean;
  disabled: boolean;
  imagesEnabled: boolean;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      onPress={onToggle}
      onLongPress={onOpen}
      delayLongPress={400}
      disabled={disabled}
      accessibilityActions={[{ name: 'open', label: 'Open page' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'open') onOpen();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done, disabled }}
      accessibilityLabel={`${item.name} mastered`}
      style={({ pressed }) => [
        styles.tile,
        { width },
        done && styles.tileDone,
        pressed && styles.tilePressed,
      ]}
    >
      <Thumb
        name={item.name}
        imageUrl={item.imageUrl}
        size={width - space.sm * 2}
        imagesEnabled={imagesEnabled}
        style={[styles.tileImage, !done && styles.tileImageDim]}
      />
      {done ? (
        <View style={styles.check}>
          <Ionicons name="checkmark" size={14} color={colors.background} />
        </View>
      ) : null}
      <Text style={[styles.tileName, !done && styles.tileNameDim]} numberOfLines={2}>
        {item.name}
      </Text>
      <Text style={styles.tilePoints}>
        {masteryPoints(item.categoryId, item.maxRank).toLocaleString()} pts
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1 },
  topButton: {
    position: 'absolute',
    right: space.lg,
    bottom: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: 999,
    backgroundColor: colors.accent,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  topLabel: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.background },
  content: { padding: space.lg, gap: space.sm, maxWidth: 720, width: '100%', alignSelf: 'center' },
  header: { gap: space.md, marginBottom: space.xs },
  summary: { gap: space.sm },
  summaryTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  big: { fontFamily: fonts.headingBold, fontSize: 30, color: colors.text },
  bigOf: { fontFamily: fonts.heading, fontSize: 16, color: colors.textMuted },
  percent: { fontFamily: fonts.headingBold, fontSize: 18, color: colors.accent },
  note: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.danger },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceRaised, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.progress },
  segmented: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  segment: { flex: 1, paddingVertical: 9, borderRadius: radius.md, alignItems: 'center' },
  segmentOn: { backgroundColor: colors.surfaceRaised },
  segmentLabel: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.textMuted },
  segmentLabelOn: { color: colors.text },
  columns: { gap: space.sm },
  tile: {
    padding: space.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tileDone: { borderColor: colors.accent, backgroundColor: colors.accentDim },
  tilePressed: { opacity: 0.7 },
  tileImage: { backgroundColor: colors.surfaceRaised, marginBottom: space.sm },
  tileImageDim: { opacity: 0.45 },
  check: {
    position: 'absolute',
    top: space.sm + 4,
    right: space.sm + 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileName: { fontFamily: fonts.heading, fontSize: 13, color: colors.text, minHeight: 34 },
  tileNameDim: { color: colors.textMuted },
  tilePoints: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted, marginTop: 2 },
}));
