import type { Refinement } from '@codex/shared';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Chips } from '../components/Chips';
import { SearchInput } from '../components/SearchField';
import { LoadingView } from '../components/StateView';
import { useGame } from '../data/BundleProvider';
import type { Db } from '../data/db';
import { findRelicsForPart } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { fonts, makeStyles, space } from '../theme';
import { formatChance, REFINEMENTS, refinementLabel, type RelicHit } from './relics';
import { useVarziaRelics } from '../live/useWorldState';
import { RelicBadge, RelicDropSources, RelicRewards, useRelicStyles } from './relicViews';
import { WantedRelics } from './WantedRelics';

const REFINEMENT_CHIPS = REFINEMENTS.map((r) => ({ id: r, label: refinementLabel(r) }));

/** Relics for the Prime parts you want, and a finder for any part. */
export function RelicsScreen({ gameId }: { gameId: string }) {
  const relicStyles = useRelicStyles();
  const styles = useStyles();
  const loaded = useGame(gameId);
  const [text, setText] = useState('');
  const [refinement, setRefinement] = useState<Refinement>('intact');
  const [open, setOpen] = useState<string | null>(null);
  const query = text.trim();
  const hits = useQuery(loaded && query ? `relic-hits:${query}:${refinement}` : null, () =>
    findRelicsForPart(loaded!.db, query, refinement),
  );
  if (!loaded) return <LoadingView />;

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>Refinement</Text>
      <Chips
        chips={REFINEMENT_CHIPS}
        active={refinement}
        onChange={(id) => setRefinement(id as Refinement)}
      />
      <WantedRelics gameId={gameId} loaded={loaded} refinement={refinement} />

      <Text style={styles.heading}>Find a part</Text>
      <SearchInput
        value={text}
        onChangeText={(t) => {
          setText(t);
          setOpen(null);
        }}
        onClear={() => setText('')}
        placeholder="Search a Prime item or part, e.g. Braton Prime"
        accessibilityLabel="Search relics by part"
      />
      {!query ? (
        <Text style={relicStyles.hint}>
          Type a part name to see every relic that drops it, and how likely it is at the chosen
          refinement.
        </Text>
      ) : hits.status === 'loading' ? (
        <LoadingView />
      ) : hits.status === 'error' ? (
        <Text style={relicStyles.hint}>Search failed: {hits.error.message}</Text>
      ) : hits.data.length === 0 ? (
        <Text style={relicStyles.hint}>No relic drops this part.</Text>
      ) : (
        hits.data.map((hit) => {
          const key = `${hit.relicId}|${hit.itemName}`;
          return (
            <HitRow
              key={key}
              hit={hit}
              expanded={open === key}
              onToggle={() => setOpen(open === key ? null : key)}
              db={loaded.db}
              refinement={refinement}
            />
          );
        })
      )}
    </ScrollView>
  );
}

function HitRow({
  hit,
  expanded,
  onToggle,
  db,
  refinement,
}: {
  hit: RelicHit;
  expanded: boolean;
  onToggle: () => void;
  db: Db;
  refinement: Refinement;
}) {
  const relicStyles = useRelicStyles();
  const varzia = useVarziaRelics();
  const fromVarzia = hit.uniqueName !== null && varzia.includes(hit.uniqueName);
  return (
    <View style={relicStyles.card}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={relicStyles.row}
      >
        <View style={relicStyles.rowText}>
          <View style={relicStyles.nameRow}>
            <Text style={relicStyles.name}>{hit.name} Relic</Text>
            <RelicBadge vaulted={hit.vaulted} varzia={fromVarzia} />
          </View>
          <Text style={relicStyles.meta} numberOfLines={1}>
            {hit.itemName} · {hit.rarity}
          </Text>
        </View>
        <Text style={relicStyles.chance}>{formatChance(hit.chance)}</Text>
      </Pressable>
      {expanded ? (
        <>
          <RelicRewards db={db} relicId={hit.relicId} refinement={refinement} />
          <RelicDropSources
            db={db}
            relicName={hit.name}
            vaulted={hit.vaulted}
            varzia={fromVarzia}
          />
        </>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xl * 2 },
  heading: { fontFamily: fonts.heading, fontSize: 13, color: colors.accent, marginTop: space.sm },
}));
