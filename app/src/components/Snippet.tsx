import { StyleSheet, Text } from 'react-native';
import { HIGHLIGHT_END, HIGHLIGHT_START } from '../data/repo';
import { colors, fonts, space } from '../theme';

/** Renders a search snippet with the matched words highlighted. */
export function Snippet({ text }: { text: string }) {
  const parts = text.split(new RegExp(`(${HIGHLIGHT_START}[^${HIGHLIGHT_END}]*${HIGHLIGHT_END})`));
  return (
    <Text style={styles.snippet} numberOfLines={2}>
      {parts.map((p, i) =>
        p.startsWith(HIGHLIGHT_START) ? (
          <Text key={i} style={styles.highlight}>
            {p.slice(1, -1)}
          </Text>
        ) : (
          p
        ),
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  snippet: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
    marginTop: space.xs,
  },
  highlight: { color: colors.accent, fontFamily: fonts.bodyMedium },
});
