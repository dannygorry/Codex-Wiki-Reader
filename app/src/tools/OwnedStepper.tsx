import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { fonts, makeStyles, radius, space, useColors } from '../theme';

const MAX = 999;

/** − / count / + for how many of one relic the player owns. */
export function OwnedStepper({
  name,
  count,
  onChange,
}: {
  name: string;
  count: number;
  onChange: (next: number) => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const step = (label: string, icon: 'remove' | 'add', next: number, disabled: boolean) => (
    <Pressable
      onPress={() => onChange(next)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={4}
      style={({ pressed }) => [
        styles.button,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={icon} size={20} color={colors.accent} />
    </Pressable>
  );
  return (
    <View style={styles.row}>
      {step(`Fewer ${name}`, 'remove', count - 1, count <= 0)}
      <Text style={[styles.count, count > 0 && styles.countOwned]} accessibilityLiveRegion="polite">
        {count} owned
      </Text>
      {step(`More ${name}`, 'add', count + 1, count >= MAX)}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  button: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.7 },
  count: {
    minWidth: 72,
    textAlign: 'center',
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.textMuted,
  },
  countOwned: { color: colors.accent },
}));
