import { View } from 'react-native';
import { makeStyles } from '../theme';

/**
 * The Orokin divider: a thin accent line with a small diamond. Left-aligned under screen
 * titles; `centered` puts the diamond in the middle, for article titles.
 */
export function OrokinRule({ centered = false }: { centered?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.rule} accessible={false}>
      <View style={[styles.line, centered ? styles.grow : styles.short]} />
      <View style={styles.diamond} />
      <View style={[styles.line, styles.grow, styles.faint]} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  rule: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  line: { height: 1, backgroundColor: colors.accent },
  short: { width: 28 },
  grow: { flex: 1 },
  faint: { opacity: 0.35 },
  diamond: {
    width: 7,
    height: 7,
    backgroundColor: colors.accent,
    transform: [{ rotate: '45deg' }],
  },
}));
