import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { fonts, makeStyles, space } from '../theme';
import { OrokinRule } from './OrokinRule';

/** A tab's title in Orokin capitals, with the divider under it and an optional line below. */
export function ScreenTitle({
  title,
  subtitle,
  style,
}: {
  title: string;
  subtitle?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  return (
    <View style={style}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <OrokinRule />
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 30,
    color: colors.headerText,
    letterSpacing: 1,
    marginBottom: space.xs,
  },
  subtitle: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted, marginTop: space.sm },
}));
