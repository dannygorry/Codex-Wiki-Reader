import { Ionicons } from '@expo/vector-icons';
import { Link, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { fonts, makeStyles, space, useColors } from '../theme';

/**
 * A section title, with an optional link on the right. With `open` and `onToggle` the title
 * folds the section: tapping it shows or hides what follows.
 */
export function SectionHeader({
  title,
  action,
  open,
  onToggle,
}: {
  title: string;
  action?: { label: string; href: Href };
  open?: boolean;
  onToggle?: () => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.row}>
      {onToggle ? (
        <Pressable
          onPress={onToggle}
          accessibilityRole="button"
          accessibilityState={{ expanded: !!open }}
          style={styles.toggle}
        >
          <Text style={styles.title}>{title}</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.accent} />
        </Pressable>
      ) : (
        <Text style={styles.title}>{title}</Text>
      )}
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
  toggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  title: {
    fontFamily: fonts.heading,
    fontSize: 13,
    color: colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  action: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.textMuted },
}));
