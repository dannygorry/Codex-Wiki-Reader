import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts, radius, space } from '../theme';

/** A button for the tools. While `loading` it shows a spinner and ignores presses. */
export function ToolButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  danger?: boolean;
}) {
  const blocked = disabled || loading;
  const tint = danger ? colors.danger : colors.accent;
  return (
    <Pressable
      onPress={blocked ? undefined : onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: blocked, busy: loading }}
      style={[styles.button, { borderColor: tint }, blocked && styles.blocked]}
    >
      {loading ? <ActivityIndicator size="small" color={tint} /> : null}
      <Text style={[styles.label, { color: tint }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  blocked: { opacity: 0.45 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14 },
});
