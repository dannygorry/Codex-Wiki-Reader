import type { Item } from '@codex/shared';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { LoadingView } from '../components/StateView';
import { Thumb } from '../components/Thumb';
import type { Db } from '../data/db';
import { getPrimePartChances, getPrimeRelicParts } from '../data/toolsRepo';
import { useQuery } from '../data/useQuery';
import { colors, fonts, radius, space } from '../theme';
import { rankPrimes, rankRelics, type RelicPick } from './mastery';
import { RelicRewards, VaultedBadge } from './relicViews';

const SHOWN = 15;
/** Item pictures shown on a relic card before "+N". */
const FACES = 5;

/** Each relic era's metal, so eras can be told apart at a glance. */
const ERA_COLORS: Record<string, string> = {
  Lith: '#C2875A',
  Meso: '#AEB8C4',
  Neo: '#D8B65A',
  Axi: '#8FD0E0',
  Requiem: '#D46A6A',
};

/** The relics that bring the most mastery per opening, given what is not mastered yet. */
export function RelicPlans({
  db,
  items,
  mastered,
  imagesEnabled,
}: {
  db: Db;
  items: Item[];
  mastered: ReadonlySet<string>;
  imagesEnabled: boolean;
}) {
  const [showVaulted, setShowVaulted] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const data = useQuery(`mastery-relics:${showVaulted}`, async () => ({
    chances: await getPrimePartChances(db, showVaulted),
    parts: await getPrimeRelicParts(db, showVaulted),
  }));
  const picks = useMemo(
    () =>
      data.status === 'ready'
        ? rankRelics(rankPrimes(items, data.data.chances, mastered), data.data.parts)
        : [],
    [items, data, mastered],
  );
  const images = useMemo(() => new Map(items.map((i) => [i.id, i.imageUrl])), [items]);
  const imageFor = useCallback(
    (id: string | null) => (imagesEnabled && id ? (images.get(id) ?? null) : null),
    [images, imagesEnabled],
  );

  return (
    <View style={styles.wrap}>
      <Text style={styles.note}>
        Ranked by the mastery points one opening is likely to bring, from the Prime items you have
        not mastered. Tap a relic to see what it drops.
      </Text>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Include vaulted relics</Text>
        <Switch
          value={showVaulted}
          onValueChange={(v) => {
            setShowVaulted(v);
            setOpen(null);
          }}
          accessibilityLabel="Include vaulted relics"
          trackColor={{ true: colors.accent }}
        />
      </View>
      {data.status === 'loading' ? (
        <LoadingView />
      ) : data.status === 'error' ? (
        <Text style={styles.error}>Couldn't load relic data: {data.error.message}</Text>
      ) : picks.length === 0 ? (
        <Text style={styles.note}>
          No relic drops a part you still need.
          {showVaulted ? '' : ' Include vaulted relics to see older Prime items.'}
        </Text>
      ) : (
        picks
          .slice(0, SHOWN)
          .map((pick) => (
            <PickCard
              key={pick.relicId}
              pick={pick}
              db={db}
              imagesEnabled={imagesEnabled}
              imageFor={imageFor}
              expanded={open === pick.relicId}
              onToggle={() => setOpen(open === pick.relicId ? null : pick.relicId)}
            />
          ))
      )}
    </View>
  );
}

function PickCard({
  pick,
  db,
  imagesEnabled,
  imageFor,
  expanded,
  onToggle,
}: {
  pick: RelicPick;
  db: Db;
  imagesEnabled: boolean;
  imageFor: (id: string | null) => string | null;
  expanded: boolean;
  onToggle: () => void;
}) {
  const era = pick.name.split(' ')[0] ?? '';
  const eraColor = ERA_COLORS[era] ?? colors.textMuted;
  const code = pick.name.slice(era.length).trim();
  const extra = pick.items.length - FACES;
  return (
    <View style={[styles.card, expanded && styles.cardOpen]}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${pick.name} relic, about ${Math.round(pick.score)} mastery points per opening, for ${pick.items.map((i) => i.name).join(', ')}`}
        style={({ pressed }) => [styles.cardBody, pressed && styles.pressed]}
      >
        <View style={styles.top}>
          <View style={[styles.emblem, { borderColor: eraColor }]}>
            <Text style={[styles.emblemEra, { color: eraColor }]}>{era}</Text>
            <Text style={styles.emblemCode}>{code}</Text>
          </View>
          <View style={styles.titleBlock}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{pick.name} Relic</Text>
              {pick.vaulted ? <VaultedBadge /> : null}
            </View>
            <Text style={styles.meta}>
              Parts for {pick.items.length} {pick.items.length === 1 ? 'item' : 'items'}
            </Text>
          </View>
          <View style={styles.score}>
            <Text style={styles.scoreValue}>{Math.round(pick.score).toLocaleString()}</Text>
            <Text style={styles.scoreLabel}>points per opening</Text>
          </View>
        </View>
        <View style={styles.faces}>
          {pick.items.slice(0, FACES).map((item) => (
            <View key={item.id} style={styles.face}>
              <Thumb
                name={item.name}
                imageUrl={item.imageUrl}
                size={48}
                imagesEnabled={imagesEnabled}
              />
              <Text style={styles.faceName} numberOfLines={2}>
                {item.name.replace(/ Prime$/, '')}
              </Text>
            </View>
          ))}
          {extra > 0 ? (
            <View style={styles.face}>
              <View style={styles.more}>
                <Text style={styles.moreText}>+{extra}</Text>
              </View>
            </View>
          ) : null}
        </View>
      </Pressable>
      {expanded ? (
        <RelicRewards db={db} relicId={pick.relicId} refinement="intact" imageFor={imageFor} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  note: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.danger },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchLabel: { fontFamily: fonts.body, fontSize: 14, color: colors.text },
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  cardOpen: { borderColor: colors.accent },
  cardBody: { padding: space.md, gap: space.md },
  pressed: { opacity: 0.7 },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  emblem: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  emblemEra: { fontFamily: fonts.heading, fontSize: 10 },
  emblemCode: { fontFamily: fonts.headingBold, fontSize: 16, color: colors.text },
  titleBlock: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  name: { fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  score: { alignItems: 'flex-end' },
  scoreValue: { fontFamily: fonts.headingBold, fontSize: 22, color: colors.accent },
  scoreLabel: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted },
  faces: { flexDirection: 'row', gap: space.sm },
  face: { width: 52, alignItems: 'center', gap: 4 },
  faceName: { fontFamily: fonts.body, fontSize: 10, color: colors.textMuted, textAlign: 'center' },
  more: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: { fontFamily: fonts.heading, fontSize: 14, color: colors.textMuted },
});
