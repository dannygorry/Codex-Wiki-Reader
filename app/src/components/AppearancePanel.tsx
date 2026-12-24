import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { fonts, makeStyles, radius, space, useColors } from '../theme';
import {
  DEFAULT_SLOTS,
  normalizeHex,
  PRESETS,
  sameSlots,
  SLOT_HINTS,
  SLOT_LABELS,
  SLOTS,
  type Slot,
  swatchRows,
} from '../theme/palette';
import {
  applyPreset,
  randomizeTheme,
  resetSlot,
  resetTheme,
  setSlot,
  useThemeSlots,
} from '../theme/themeStore';

/**
 * The app's colours, set the way Warframe's appearance panel sets a Warframe's: six slots, each
 * with a swatch that opens a colour grid, and a reset arrow. Changes apply at once and are kept.
 */
export function AppearancePanel() {
  const styles = useStyles();
  const slots = useThemeSlots();
  const [open, setOpen] = useState<Slot | null>(null);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Preview />
      <View style={styles.presets}>
        {PRESETS.map((preset) => {
          const selected = sameSlots(slots, preset.slots);
          return (
            <Pressable
              key={preset.name}
              onPress={() => {
                applyPreset(preset.slots);
                setOpen(null);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${preset.name} colours`}
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                styles.preset,
                selected && styles.presetSelected,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.presetDots}>
                {(['primary', 'secondary', 'accents'] as const).map((slot) => (
                  <View
                    key={slot}
                    style={[styles.presetDot, { backgroundColor: preset.slots[slot] }]}
                  />
                ))}
              </View>
              <Text style={styles.presetName}>{preset.name}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.panel}>
        {SLOTS.map((slot) => (
          <View key={slot}>
            <View style={styles.row}>
              <Pressable
                style={styles.rowMain}
                onPress={() => setOpen(open === slot ? null : slot)}
                accessibilityRole="button"
                accessibilityLabel={`${SLOT_LABELS[slot]}, ${slots[slot]}`}
                accessibilityHint={`Colours the ${SLOT_HINTS[slot].toLowerCase()}`}
                accessibilityState={{ expanded: open === slot }}
              >
                <View style={styles.rowText}>
                  <Text style={styles.label}>{SLOT_LABELS[slot]}</Text>
                  <Text style={styles.hint}>{SLOT_HINTS[slot]}</Text>
                </View>
                <View
                  style={[
                    styles.swatch,
                    { backgroundColor: slots[slot] },
                    open === slot && styles.swatchOpen,
                  ]}
                />
              </Pressable>
              <IconButton
                icon="refresh"
                label={`Reset ${SLOT_LABELS[slot]}`}
                disabled={slots[slot] === DEFAULT_SLOTS[slot]}
                onPress={() => resetSlot(slot)}
              />
            </View>
            {open === slot ? <ColorGrid slot={slot} value={slots[slot]} /> : null}
          </View>
        ))}
        <Pressable
          style={({ pressed }) => [styles.row, styles.action, pressed && styles.pressed]}
          onPress={randomizeTheme}
          accessibilityRole="button"
        >
          <Text style={[styles.label, styles.actionLabel]}>Random colors</Text>
          <Ionicons name="shuffle" size={22} style={styles.actionIcon} />
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.row, styles.action, pressed && styles.pressed]}
          onPress={() => {
            resetTheme();
            setOpen(null);
          }}
          accessibilityRole="button"
        >
          <Text style={[styles.label, styles.actionLabel]}>Default colors</Text>
          <Ionicons name="refresh" size={22} style={styles.actionIcon} />
        </Pressable>
      </View>
    </ScrollView>
  );
}

function IconButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={22} color={disabled ? colors.border : colors.accent} />
    </Pressable>
  );
}

/** The colour grid for one slot, with a field for an exact hex colour. */
function ColorGrid({ slot, value }: { slot: Slot; value: string }) {
  const styles = useStyles();
  const colors = useColors();
  const rows = useMemo(swatchRows, []);
  const [draft, setDraft] = useState(value);
  const valid = normalizeHex(draft) !== null;

  // Follow changes made elsewhere (a swatch, a reset, random colours).
  useEffect(() => setDraft(value), [value]);

  const onDraft = (text: string) => {
    setDraft(text);
    const hex = normalizeHex(text);
    if (hex && text.replace('#', '').length === 6) setSlot(slot, hex);
  };

  return (
    <View style={styles.grid}>
      {rows.map((row, r) => (
        <View key={r} style={styles.gridRow}>
          {row.map((hex) => {
            const selected = hex === value;
            return (
              <Pressable
                key={hex}
                onPress={() => setSlot(slot, hex)}
                accessibilityRole="button"
                accessibilityLabel={hex}
                accessibilityState={{ selected }}
                style={[
                  styles.cell,
                  { backgroundColor: hex },
                  selected && { borderColor: colors.text, borderWidth: 2 },
                ]}
              />
            );
          })}
        </View>
      ))}
      <View style={styles.hexRow}>
        <Text style={styles.hint}>Hex</Text>
        <TextInput
          value={draft}
          onChangeText={onDraft}
          onEndEditing={() => setDraft(value)}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={7}
          accessibilityLabel={`${SLOT_LABELS[slot]} hex colour`}
          style={[styles.hexInput, !valid && styles.hexInvalid]}
          placeholderTextColor={colors.textMuted}
          placeholder="#CFAE6B"
        />
        {!valid ? <Text style={styles.error}>Use 6 hex digits, like #CFAE6B</Text> : null}
      </View>
    </View>
  );
}

/** A small card that shows every slot at once: background, card, border, accent, timer, bar. */
function Preview() {
  const styles = useStyles();
  return (
    <View style={styles.preview} accessibilityLabel="Preview of the current colours">
      <View style={styles.previewTop}>
        <Text style={styles.previewTitle}>Meso K9 Relic</Text>
        <Text style={styles.previewTimer}>1h 12m</Text>
      </View>
      <Text style={styles.hint}>3 fissures open for it now</Text>
      <View style={styles.previewBar}>
        <View style={styles.previewFill} />
      </View>
      <View style={styles.previewChip}>
        <Text style={styles.previewChipText}>Steel Path</Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, gap: space.lg },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  preset: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  presetSelected: { borderColor: colors.accent, backgroundColor: colors.accentDim },
  presetDots: { flexDirection: 'row' },
  presetDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: -4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  presetName: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text, marginLeft: 4 },
  panel: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingLeft: space.lg,
  },
  rowText: { flex: 1 },
  label: { fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  hint: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  swatch: {
    width: 44,
    height: 26,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.textMuted,
  },
  swatchOpen: { borderWidth: 2, borderColor: colors.accent },
  iconButton: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  action: { justifyContent: 'space-between', paddingVertical: space.md, paddingLeft: space.lg },
  actionLabel: { flex: 1 },
  actionIcon: { color: colors.accent, width: 52, textAlign: 'center' },
  grid: {
    padding: space.md,
    gap: 4,
    backgroundColor: colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  gridRow: { flexDirection: 'row', gap: 4 },
  cell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(127, 127, 127, 0.35)',
  },
  hexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space.sm,
    marginTop: space.sm,
  },
  hexInput: {
    minWidth: 110,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
  },
  hexInvalid: { borderColor: colors.danger },
  error: { fontFamily: fonts.body, fontSize: 12, color: colors.danger },
  preview: {
    padding: space.lg,
    gap: space.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  previewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  previewTitle: { fontFamily: fonts.display, fontSize: 17, color: colors.text },
  previewTimer: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.timer },
  previewBar: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  previewFill: { width: '62%', height: 6, borderRadius: 3, backgroundColor: colors.progress },
  previewChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.accentDim,
  },
  previewChipText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.accent },
}));
