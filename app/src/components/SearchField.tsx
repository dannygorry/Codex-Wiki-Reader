import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { fonts, makeStyles, radius, space, useColors } from '../theme';

/** A tappable search box that opens a search screen. */
export function SearchButton({
  placeholder,
  onPress,
}: {
  placeholder: string;
  onPress: () => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable onPress={onPress} style={styles.box} accessibilityRole="search">
      <Ionicons name="search" size={18} color={colors.textMuted} />
      <Text style={styles.placeholder}>{placeholder}</Text>
    </Pressable>
  );
}

/** The real search input, with a clear button. */
export function SearchInput({
  onClear,
  value,
  ...props
}: TextInputProps & { onClear: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.box}>
      <Ionicons name="search" size={18} color={colors.textMuted} />
      <TextInput
        value={value}
        style={styles.input}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accent}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        {...props}
      />
      {value ? (
        <Pressable onPress={onClear} hitSlop={10} accessibilityLabel="Clear search">
          <Ionicons name="close-circle" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    height: 46,
    paddingHorizontal: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  placeholder: { fontFamily: fonts.body, fontSize: 15, color: colors.textMuted },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.text, paddingVertical: 0 },
}));
