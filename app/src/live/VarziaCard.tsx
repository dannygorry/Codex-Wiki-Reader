import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import type { Db } from '../data/db';
import { getItemsByIds } from '../data/repo';
import { getRelicNamesByUniqueNames } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { fonts, makeStyles, radius, space, useColors } from '../theme';
import { formatCountdown, varziaRelicIds, type Varzia } from './worldState';

/**
 * Varzia's Prime Resurgence: the Prime items she sells, each marked mastered or not, and the
 * vaulted relics she sells, which the relic picks count while she is here.
 */
export function VarziaCard({
  varzia,
  now,
  db,
  mastered,
}: {
  varzia: Varzia;
  now: number;
  db: Db;
  mastered: ReadonlySet<string> | null;
}) {
  const styles = useStyles();
  const colors = useColors();
  const relicIds = varziaRelicIds(varzia, now);
  const offerIds = varzia.offers.map((o) => o.uniqueName);
  const stock = useQuery(`varzia:${offerIds.join(',')}`, async () => ({
    items: await getItemsByIds(db, offerIds),
    relics: await getRelicNamesByUniqueNames(db, relicIds),
  }));
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>Varzia</Text>
        <Text style={styles.time}>leaves in {formatCountdown(varzia.expiry - now)}</Text>
      </View>
      <Text style={styles.muted}>At {varzia.location}, for Aya and Regal Aya</Text>
      {stock.status === 'ready' ? (
        <>
          {stock.data.items.map((item) => {
            const done = mastered?.has(item.id) ?? false;
            return (
              <View key={item.id} style={styles.row}>
                <Text style={styles.item} numberOfLines={1}>
                  {item.name}
                </Text>
                {mastered ? (
                  <View style={styles.status}>
                    <Ionicons
                      name={done ? 'checkmark-circle' : 'ellipse-outline'}
                      size={14}
                      color={done ? colors.accent : colors.textMuted}
                    />
                    <Text style={[styles.muted, done && styles.done]}>
                      {done ? 'Mastered' : 'Not mastered'}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })}
          {stock.data.relics.length ? (
            <Text style={styles.muted}>Relics: {stock.data.relics.join(', ')}</Text>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    padding: space.md,
    gap: space.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: { fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  time: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.timer },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  item: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.text },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  muted: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  done: { color: colors.accent },
}));
