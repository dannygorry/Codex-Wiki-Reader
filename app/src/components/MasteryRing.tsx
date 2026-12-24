import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { fonts, makeStyles, useColors } from '../theme';

/** A percentage the way the mastery screens show it: one decimal under 10%, whole above. */
export function formatPercent(percent: number): string {
  return `${percent < 10 ? Math.floor(percent * 10) / 10 : Math.floor(percent)}%`;
}

/** A ring that fills with the share of mastery points earned, with the percentage inside. */
export function MasteryRing({ percent, size = 76 }: { percent: number; size?: number }) {
  const styles = useStyles();
  const colors = useColors();
  const stroke = Math.max(4, Math.round(size / 13));
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const filled = Math.min(Math.max(percent, 0), 100) / 100;
  return (
    <View
      style={{ width: size, height: size }}
      accessibilityRole="progressbar"
      accessibilityLabel={`${formatPercent(percent)} of mastery points earned`}
      accessibilityValue={{ min: 0, max: 100, now: Math.floor(percent) }}
    >
      {/* Turned a quarter so the ring fills from the top. */}
      <Svg width={size} height={size} style={styles.turned}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.surfaceRaised}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.progress}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap={filled > 0 ? 'round' : 'butt'}
          strokeDasharray={`${circumference * filled} ${circumference}`}
        />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <Text style={[styles.value, { fontSize: Math.round(size / 4.6) }]}>
          {formatPercent(percent)}
        </Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  turned: { transform: [{ rotate: '-90deg' }] },
  center: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { fontFamily: fonts.displayBold, color: colors.accent },
}));
