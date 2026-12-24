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
      <View style={styles.line} />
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
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.xl,
    marginBottom: space.md,
  },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  title: { fontFamily: fonts.displayBold, fontSize: 14, color: colors.accent, letterSpacing: 1 },
  // A thin accent line runs from the title to the link, Orokin style.
  line: { flex: 1, height: 1, backgroundColor: colors.accent, opacity: 0.3 },
  action: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.textMuted },
}));
