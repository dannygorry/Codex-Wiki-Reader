import { createContext, useContext, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, space, TEXT_SCALES } from '../theme';

interface TextSizeState {
  scale: number;
  step: number;
  setStep: (step: number) => void;
}

const TextSizeContext = createContext<TextSizeState>({ scale: 1, step: 1, setStep: () => {} });

/** Keeps the chosen article text size while the app is open. */
export function TextSizeProvider({ children }: { children: ReactNode }) {
  const [step, setStep] = useState(1);
  const scale = TEXT_SCALES[step] ?? 1;
  return (
    <TextSizeContext.Provider value={{ scale, step, setStep }}>{children}</TextSizeContext.Provider>
  );
}

export const useTextSize = () => useContext(TextSizeContext);

export function TextSizeControl() {
  const { step, setStep } = useTextSize();
  const canShrink = step > 0;
  const canGrow = step < TEXT_SCALES.length - 1;
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityLabel="Smaller text"
        disabled={!canShrink}
        onPress={() => setStep(step - 1)}
        style={[styles.button, !canShrink && styles.disabled]}
        hitSlop={8}
      >
        <Text style={[styles.label, { fontSize: 13 }]}>A</Text>
      </Pressable>
      <Pressable
        accessibilityLabel="Larger text"
        disabled={!canGrow}
        onPress={() => setStep(step + 1)}
        style={[styles.button, !canGrow && styles.disabled]}
        hitSlop={8}
      >
        <Text style={[styles.label, { fontSize: 18 }]}>A</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.xs },
  button: {
    width: 34,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
  },
  disabled: { opacity: 0.35 },
  label: { fontFamily: fonts.headingBold, color: colors.text },
});
