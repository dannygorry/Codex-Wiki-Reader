import type { Item } from '@codex/shared';
import { useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { ItemPicker } from '../components/ItemPicker';
import { ItemRow } from '../components/ItemRow';
import { LoadingView } from '../components/StateView';
import { useGame } from '../data/BundleProvider';
import type { Db } from '../data/db';
import type { SavedBuild, SavedSlot } from '../data/buildStore';
import { getItemsByIds } from '../data/repo';
import { fonts, makeStyles, space, useColors } from '../theme';
import { BuildSummary } from './BuildSummary';
import { GEAR_CATEGORIES } from './itemKinds';
import { capacity, type Build, type BuildSlot } from './modBuild';
import { ModSlotRow } from './ModSlotRow';
import { toModInfo } from './modStats';
import { SavedBuilds } from './SavedBuilds';
import { ToolButton } from './ToolButton';

const SLOT_COUNT = 8;

const emptySlot = (): BuildSlot => ({ mod: null, rank: 0, slotPolarity: null });
const emptyBuild = (item: Item): Build => ({
  slots: Array.from({ length: SLOT_COUNT }, emptySlot),
  aura: item.categoryId === 'warframes' ? emptySlot() : null,
  reactor: false,
});

const toSavedSlot = (s: BuildSlot): SavedSlot => ({
  modId: s.mod?.itemId ?? null,
  rank: s.rank,
  polarity: s.slotPolarity,
});

/** Pick a Warframe or weapon, fill its mod slots, and see the capacity and modded stats. */
export function ModBuilderScreen({ gameId }: { gameId: string }) {
  const styles = useStyles();
  const loaded = useGame(gameId);
  const [item, setItem] = useState<Item | null>(null);
  const [build, setBuild] = useState<Build | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  if (!loaded) return <LoadingView />;
  const { db, game } = loaded;

  const choose = (picked: Item | null) => {
    setItem(picked);
    setBuild(picked ? emptyBuild(picked) : null);
    setLoadError(null);
  };

  const load = async (saved: SavedBuild) => {
    setLoadError(null);
    const ids = [saved.itemId, ...saved.slots.map((s) => s.modId), saved.aura?.modId].filter(
      (id): id is string => !!id,
    );
    let items: Item[];
    try {
      items = await getItemsByIds(db, ids);
    } catch {
      setLoadError("Couldn't load that build. Try again.");
      return;
    }
    const target = items.find((i) => i.id === saved.itemId);
    if (!target) {
      setLoadError('That build is for an item that is no longer in the game data.');
      return;
    }
    const slotOf = (s: SavedSlot | undefined): BuildSlot => {
      const found = s?.modId ? items.find((i) => i.id === s.modId) : undefined;
      const mod = found ? toModInfo(found) : null;
      return mod && s
        ? { mod, rank: Math.min(Math.max(s.rank, 0), mod.fusionLimit), slotPolarity: s.polarity }
        : { ...emptySlot(), slotPolarity: s?.polarity ?? null };
    };
    const missing = ids.filter(
      (id) => id !== saved.itemId && !items.some((i) => i.id === id),
    ).length;
    if (missing) {
      setLoadError(
        `${missing} mod${missing === 1 ? ' is' : 's are'} no longer in the game data and ${missing === 1 ? 'was' : 'were'} left out.`,
      );
    }
    setItem(target);
    setBuild({
      slots: Array.from({ length: SLOT_COUNT }, (_, i) => slotOf(saved.slots[i])),
      aura: target.categoryId === 'warframes' ? slotOf(saved.aura ?? undefined) : null,
      reactor: saved.reactor,
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {item && build ? (
        <Editor
          gameId={gameId}
          db={db}
          imagesEnabled={game.imagesEnabled}
          item={item}
          build={build}
          onBuild={setBuild}
          onChangeItem={() => choose(null)}
        />
      ) : (
        <>
          <Text style={styles.heading}>Warframe or weapon</Text>
          <ItemPicker
            db={db}
            gameId={gameId}
            imagesEnabled={game.imagesEnabled}
            categoryIds={GEAR_CATEGORIES}
            placeholder="Search a Warframe or weapon"
            onPick={choose}
          />
          <Text style={styles.note}>
            Fills mod slots at their highest rank. Capacity assumes a rank 30 item. Conditional
            effects, element combining, Rivens, Arcanes and Shards are not counted.
          </Text>
        </>
      )}
      {loadError ? <Text style={styles.error}>{loadError}</Text> : null}
      <SavedBuilds
        gameId={gameId}
        defaultName={item ? `${item.name} build` : 'My build'}
        capacity={item && build ? capacity(build) : null}
        makeBuild={(id, name) => ({
          id,
          name,
          itemId: item!.id,
          reactor: build!.reactor,
          slots: build!.slots.map(toSavedSlot),
          aura: build!.aura ? toSavedSlot(build!.aura) : null,
        })}
        onLoad={load}
      />
    </ScrollView>
  );
}

function Editor({
  gameId,
  db,
  imagesEnabled,
  item,
  build,
  onBuild,
  onChangeItem,
}: {
  gameId: string;
  db: Db;
  imagesEnabled: boolean;
  item: Item;
  build: Build;
  onBuild: (build: Build) => void;
  onChangeItem: () => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const taken = new Set(
    [...build.slots, ...(build.aura ? [build.aura] : [])]
      .map((s) => s.mod?.itemId)
      .filter((id): id is string => !!id),
  );
  const setSlot = (i: number, slot: BuildSlot) =>
    onBuild({ ...build, slots: build.slots.map((s, at) => (at === i ? slot : s)) });

  return (
    <>
      <View style={styles.itemBox}>
        <ItemRow gameId={gameId} item={item} imagesEnabled={imagesEnabled} />
        <ToolButton label="Change item" onPress={onChangeItem} />
      </View>

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Orokin Reactor or Catalyst (double capacity)</Text>
        <Switch
          value={build.reactor}
          onValueChange={(reactor) => onBuild({ ...build, reactor })}
          accessibilityLabel="Orokin Reactor or Catalyst"
          trackColor={{ true: colors.accent }}
        />
      </View>

      <BuildSummary item={item} build={build} />

      <Text style={styles.heading}>Mods</Text>
      {build.aura ? (
        <ModSlotRow
          db={db}
          item={item}
          label="Aura"
          aura
          slot={build.aura}
          taken={taken}
          onChange={(aura) => onBuild({ ...build, aura })}
        />
      ) : null}
      {build.slots.map((slot, i) => (
        <ModSlotRow
          key={i}
          db={db}
          item={item}
          label={`Slot ${i + 1}`}
          slot={slot}
          taken={taken}
          onChange={(s) => setSlot(i, s)}
        />
      ))}
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xl * 2 },
  heading: { fontFamily: fonts.heading, fontSize: 13, color: colors.accent, marginTop: space.sm },
  note: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  error: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.danger },
  itemBox: { gap: space.sm },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  switchLabel: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.text },
}));
