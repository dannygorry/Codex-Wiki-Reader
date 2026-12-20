import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useUserData } from '../data/UserDataProvider';
import { getSetting, setSetting } from '../data/userRepo';
import { fonts, makeStyles, radius, space, TEXT_SCALES } from '../theme';

const SETTING_KEY = 'text_size_step';

interface TextSizeState {
  scale: number;
  step: number;
  setStep: (step: number) => void;
}

const TextSizeContext = createContext<TextSizeState>({ scale: 1, step: 1, setStep: () => {} });

/** Keeps the chosen article text size, remembered between launches. */
export function TextSizeProvider({ children }: { children: ReactNode }) {
  const { db } = useUserData();
  const [step, setStepState] = useState(1);

  useEffect(() => {
    if (!db) return;
    getSetting(db, SETTING_KEY).then((v) => {
      const n = Number(v);
      if (v !== null && Number.isInteger(n) && n >= 0 && n < TEXT_SCALES.length) setStepState(n);
    });
  }, [db]);

  const setStep = useCallback(
    (next: number) => {
      setStepState(next);
      if (db) void setSetting(db, SETTING_KEY, String(next));
    },
    [db],
  );

  const scale = TEXT_SCALES[step] ?? 1;
  return (
    <TextSizeContext.Provider value={{ scale, step, setStep }}>{children}</TextSizeContext.Provider>
  );
}

export const useTextSize = () => useContext(TextSizeContext);

export function TextSizeControl() {
  const styles = useStyles();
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

const useStyles = makeStyles((colors) => ({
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
}));
