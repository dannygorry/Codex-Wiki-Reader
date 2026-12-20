import { Link, type Href } from 'expo-router';
import { Text, View } from 'react-native';
import { fonts, makeStyles, space } from '../theme';

export function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: { label: string; href: Href };
}) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text style={styles.title}>{title}</Text>
      {action ? (
        <Link href={action.href} style={styles.action}>
          {action.label}
        </Link>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: space.xl,
    marginBottom: space.md,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 13,
    color: colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  action: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.textMuted },
}));
