import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { LoadingView } from '../components/StateView';
import type { Db } from '../data/db';
import { getPrimePartChances } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { addWanted, listWanted } from '../data/wantedStore';
import { colors, fonts, radius, space } from '../theme';
import { rankPrimes } from './mastery';
import type { Item } from '@codex/shared';
import { ToolButton } from './ToolButton';

const SHOWN = 10;

/** The unmastered Prime items that give the most mastery points per relic opened. */
export function PrimePlans({
  db,
  gameId,
  items,
  mastered,
}: {
  db: Db;
  gameId: string;
  items: Item[];
  mastered: ReadonlySet<string>;
}) {
  const [showVaulted, setShowVaulted] = useState(false);
  const [wanted, setWanted] = useState<string[] | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const parts = useQuery(`mastery-parts:${showVaulted}`, () =>
    getPrimePartChances(db, showVaulted),
  );
  useEffect(() => {
    void listWanted(gameId).then(setWanted);
  }, [gameId]);

  const plans = useMemo(
    () => (parts.status === 'ready' ? rankPrimes(items, parts.data, mastered) : []),
    [items, parts, mastered],
  );

  const add = async (id: string) => {
    setSavingId(id);
    setFailed(false);
    try {
      setWanted(await addWanted(gameId, id));
    } catch {
      setFailed(true);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>Best Primes to open</Text>
      <Text style={styles.note}>
        Mastery points per relic you would expect to open, using Intact chances. It assumes you hold
        no relics or parts yet.
      </Text>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Show vaulted relics</Text>
        <Switch
          value={showVaulted}
          onValueChange={setShowVaulted}
          accessibilityLabel="Show vaulted relics"
          trackColor={{ true: colors.accent }}
        />
      </View>
      {failed ? <Text style={styles.error}>Couldn't save the wanted list. Try again.</Text> : null}
      {parts.status === 'loading' || !wanted ? (
        <LoadingView />
      ) : parts.status === 'error' ? (
        <Text style={styles.error}>Couldn't load relic data: {parts.error.message}</Text>
      ) : plans.length === 0 ? (
        <Text style={styles.note}>
          No unmastered Prime items to plan.
          {showVaulted ? '' : ' Turn on vaulted relics to include items whose parts are vaulted.'}
        </Text>
      ) : (
        plans.slice(0, SHOWN).map((p) => (
          <View key={p.item.id} style={styles.card}>
            <View style={styles.cardText}>
              <Text style={styles.name} numberOfLines={1}>
                {p.item.name}
              </Text>
              <Text style={styles.detail}>
                {p.points.toLocaleString()} points · {p.parts.length} parts · about{' '}
                {Math.round(p.cost)} relics
              </Text>
            </View>
            {wanted.includes(p.item.id) ? (
              <ToolButton label="Wanted" disabled onPress={() => undefined} />
            ) : (
              <ToolButton
                label="Add to wanted"
                loading={savingId === p.item.id}
                disabled={savingId !== null}
                onPress={() => void add(p.item.id)}
              />
            )}
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  heading: { fontFamily: fonts.heading, fontSize: 13, color: colors.accent },
  note: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.danger },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchLabel: { fontFamily: fonts.body, fontSize: 14, color: colors.text },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  cardText: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.heading, fontSize: 15, color: colors.text },
  detail: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
});
