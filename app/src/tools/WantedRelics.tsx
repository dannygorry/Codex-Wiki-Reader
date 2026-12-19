import type { Item, Refinement } from '@codex/shared';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { ItemPicker } from '../components/ItemPicker';
import { LoadingView } from '../components/StateView';
import type { LoadedGame } from '../data/BundleProvider';
import { getItemsByIds } from '../data/repo';
import { loadJson, saveJson } from '../data/toolStore';
import { getRelicHitsForItems } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { colors, fonts, radius, space } from '../theme';
import { formatChance, rankSuggestions, refinementLabel, type RelicSuggestion } from './relics';
import { relicStyles, RelicRewards, VaultedBadge } from './relicViews';

const storageKey = (gameId: string) => `tools:wanted:${gameId}`;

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
  const { db, game } = loaded;
  const [wanted, setWanted] = useState<string[] | null>(null);
  const [showVaulted, setShowVaulted] = useState(false);

  useEffect(() => {
    void loadJson<string[]>(storageKey(gameId), []).then(setWanted);
  }, [gameId]);

  const update = (next: string[]) => {
    setWanted(next);
    void saveJson(storageKey(gameId), next);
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
  const wantedItems = items.status === 'ready' ? items.data : [];

  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Wanted Prime items</Text>
      <ItemPicker
        db={db}
        gameId={gameId}
        imagesEnabled={game.imagesEnabled}
        primeOnly
        placeholder="Add a Prime item you want"
        onPick={(item: Item) => !ids.includes(item.id) && update([...ids, item.id])}
      />
      {wantedItems.length ? (
        <View style={styles.chips}>
          {wantedItems.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => update(ids.filter((id) => id !== item.id))}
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

const styles = StyleSheet.create({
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
});
