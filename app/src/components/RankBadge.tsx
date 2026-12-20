import { Text, View } from 'react-native';
import { fonts, makeStyles, radius } from '../theme';

/** Shows how far an item ranks (30, or 40 for Kuva/Tenet/Coda weapons). */
export function RankBadge({ maxRank }: { maxRank: number | null }) {
  const styles = useStyles();
  if (maxRank === null) return null;
  const high = maxRank > 30;
  return (
    <View style={[styles.badge, high && styles.high]} accessibilityLabel={`Max rank ${maxRank}`}>
      <Text style={[styles.text, high && styles.highText]}>R{maxRank}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  high: { borderColor: colors.accent, backgroundColor: colors.accentDim },
  text: { fontFamily: fonts.heading, fontSize: 12, color: colors.textMuted },
  highText: { color: colors.accent },
}));
