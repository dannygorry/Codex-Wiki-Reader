import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { fonts, makeStyles, radius, space, useColors } from '../theme';

export interface Chip {
  id: string;
  label: string;
  disabled?: boolean;
}

/**
 * Pill buttons, used for article tabs and list filters. They wrap onto more lines rather than
 * scroll sideways, so every chip stays in view on a narrow screen.
 */
export function Chips({
  chips,
  active,
  onChange,
}: {
  chips: Chip[];
  active: string;
  onChange: (id: string) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      {chips.map((c) => {
        const selected = c.id === active;
        return (
          <Pressable
            key={c.id}
            disabled={c.disabled}
            onPress={() => onChange(c.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected, disabled: c.disabled }}
            style={[styles.chip, selected && styles.selected, c.disabled && styles.disabled]}
          >
            <Text style={[styles.label, selected && styles.selectedLabel]}>{c.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * A filter with many choices, folded to one line that names the current choice. Tapping the
 * line shows every choice as chips; picking one folds it again. It starts folded.
 */
export function ChipMenu({
  label,
  chips,
  active,
  onChange,
}: {
  label: string;
  chips: Chip[];
  active: string;
  onChange: (id: string) => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const current = chips.find((c) => c.id === active)?.label ?? '';
  return (
    <View style={[styles.menu, open && styles.menuOpen]}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${label}: ${current}`}
        style={styles.menuHead}
      >
        <Text style={styles.menuLabel}>{label}</Text>
        <Text style={styles.menuValue} numberOfLines={1}>
          {current}
        </Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.accent} />
      </Pressable>
      {open ? (
        <View style={styles.menuBody}>
          <Chips
            chips={chips}
            active={active}
            onChange={(id) => {
              onChange(id);
              setOpen(false);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingVertical: space.xs },
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: 7,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.accent, backgroundColor: colors.accentDim },
  disabled: { opacity: 0.4 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.textMuted },
  selectedLabel: { color: colors.accent },
  menu: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  menuOpen: { borderColor: colors.accent },
  menuHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: 10,
  },
  menuLabel: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted },
  menuValue: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
  menuBody: { paddingHorizontal: space.sm, paddingBottom: space.sm },
}));
