import type { Item, Refinement } from '@codex/shared';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { ItemPicker } from '../components/ItemPicker';
import { LoadingView } from '../components/StateView';
import type { LoadedGame } from '../data/BundleProvider';
import { getItemsByIds } from '../data/repo';
import { addWanted, listWanted, removeWanted } from '../data/wantedStore';
import { getRelicHitsForItems } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { fonts, makeStyles, radius, space, useColors } from '../theme';
import { formatChance, rankSuggestions, refinementLabel, type RelicSuggestion } from './relics';
import { useRelicStyles, RelicRewards, VaultedBadge } from './relicViews';

/**
 * The Prime items the player wants, kept on the device, and the relics that
 * hold the most of their parts at the chosen refinement.
 */
export function WantedRelics({
  gameId,
  loaded,
  refinement,
}: {
  gameId: string;
  loaded: LoadedGame;
  refinement: Refinement;
}) {
  const relicStyles = useRelicStyles();
  const styles = useStyles();
  const colors = useColors();
  const { db, game } = loaded;
  const [wanted, setWanted] = useState<string[] | null>(null);
  const [showVaulted, setShowVaulted] = useState(false);
  const lastItems = useRef<Item[]>([]);

  useEffect(() => {
    void listWanted(gameId).then(setWanted);
  }, [gameId]);

  const [failed, setFailed] = useState(false);
  const update = (change: Promise<string[]>) => {
    setFailed(false);
    change.then(setWanted, () => setFailed(true));
  };

  const ids = wanted ?? [];
  const items = useQuery(wanted ? `wanted-items:${ids.join('|')}` : null, () =>
    getItemsByIds(db, ids),
  );
  const suggestions = useQuery(
    wanted ? `wanted-hits:${ids.join('|')}:${refinement}:${showVaulted}` : null,
    async () => rankSuggestions(await getRelicHitsForItems(db, ids, refinement, showVaulted)),
  );

  if (!wanted) return <LoadingView />;
  const wantedItems = items.status === 'ready' ? items.data : lastItems.current;
  if (items.status === 'ready') lastItems.current = items.data;

  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Wanted Prime items</Text>
      <ItemPicker
        db={db}
        gameId={gameId}
        imagesEnabled={game.imagesEnabled}
        primeOnly
        placeholder="Add a Prime item you want"
        onPick={(item: Item) => !ids.includes(item.id) && update(addWanted(gameId, item.id))}
      />
      {failed ? <Text style={styles.error}>Couldn't save the list. Try again.</Text> : null}
      {wantedItems.length ? (
        <View style={styles.chips}>
          {wantedItems.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => update(removeWanted(gameId, item.id))}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${item.name}`}
              style={styles.chip}
            >
              <Text style={styles.chipText}>{item.name}</Text>
              <Ionicons name="close" size={14} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
      ) : (
        <Text style={relicStyles.hint}>
          Add the Prime items you are after. The relics holding the most of their parts show up
          here.
        </Text>
      )}

      {ids.length ? (
        <>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Show vaulted relics</Text>
            <Switch
              value={showVaulted}
              onValueChange={setShowVaulted}
              accessibilityLabel="Show vaulted relics"
              trackColor={{ true: colors.accent }}
            />
          </View>
          <Text style={styles.heading}>Suggested relics · {refinementLabel(refinement)}</Text>
          {suggestions.status === 'loading' ? (
            <LoadingView />
          ) : suggestions.status === 'error' ? (
            <Text style={relicStyles.hint}>Couldn't load suggestions.</Text>
          ) : suggestions.data.length === 0 ? (
            <Text style={relicStyles.hint}>
              {showVaulted
                ? 'No relic holds a part of these items.'
                : 'No unvaulted relic holds a part of these items. Turn on vaulted relics to see the rest.'}
            </Text>
          ) : (
            suggestions.data.map((s) => (
              <SuggestionRow key={s.relicId} suggestion={s} db={db} refinement={refinement} />
            ))
          )}
        </>
      ) : null}
    </View>
  );
}

function SuggestionRow({
  suggestion,
  db,
  refinement,
}: {
  suggestion: RelicSuggestion;
  db: LoadedGame['db'];
  refinement: Refinement;
}) {
  const relicStyles = useRelicStyles();
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={relicStyles.card}>
      <Pressable
        onPress={() => setExpanded(!expanded)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={relicStyles.row}
      >
        <View style={relicStyles.rowText}>
          <View style={relicStyles.nameRow}>
            <Text style={relicStyles.name}>{suggestion.name} Relic</Text>
            {suggestion.vaulted ? <VaultedBadge /> : null}
          </View>
          {suggestion.parts.map((p) => (
            <Text key={p.itemName} style={relicStyles.meta} numberOfLines={1}>
              {p.itemName} · {p.rarity} · {formatChance(p.chance)}
            </Text>
          ))}
        </View>
        <Text style={relicStyles.chance}>
          {suggestion.parts.length} {suggestion.parts.length === 1 ? 'part' : 'parts'}
        </Text>
      </Pressable>
      {expanded ? (
        <RelicRewards db={db} relicId={suggestion.relicId} refinement={refinement} />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  error: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.danger },
  section: { gap: space.md },
  heading: { fontFamily: fonts.heading, fontSize: 13, color: colors.accent, marginTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: 7,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchLabel: { fontFamily: fonts.body, fontSize: 14, color: colors.text },
}));
