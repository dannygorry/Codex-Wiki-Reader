import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, makeStyles, space } from '../theme';

export function FoldingSection({
  title,
  initiallyOpen = false,
  scale = 1,
  children,
}: {
  title: string;
  initiallyOpen?: boolean;
  scale?: number;
  children: ReactNode;
}) {
  const styles = useStyles();
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => setOpen(!open)}
        style={styles.header}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Text style={[styles.title, { fontSize: 19 * scale }]}>{title}</Text>
        <Text style={styles.chevron}>{open ? '−' : '+'}</Text>
      </Pressable>
      {open ? <View style={styles.body}>{children}</View> : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  header: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md },
  title: { flex: 1, fontFamily: fonts.display, color: colors.text, letterSpacing: 0.5 },
  chevron: {
    fontFamily: fonts.bodyMedium,
    fontSize: 22,
    color: colors.accent,
    width: 24,
    textAlign: 'center',
  },
  body: { paddingBottom: space.md },
}));
