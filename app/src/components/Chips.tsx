import { Pressable, ScrollView, Text } from 'react-native';
import { fonts, makeStyles, radius, space } from '../theme';

export interface Chip {
  id: string;
  label: string;
  disabled?: boolean;
}

/** A row of pill buttons, used for article tabs and list filters. */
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
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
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
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { gap: space.sm, paddingVertical: space.xs },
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
}));
