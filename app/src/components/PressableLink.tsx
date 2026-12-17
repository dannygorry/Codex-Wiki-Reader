import { Link, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

/**
 * A pressable area that navigates to `href` and dims while pressed.
 *
 * `<Link asChild>` drops a Pressable's `style` when it is a function of the
 * pressed state (on web the card then loses its size, padding and
 * background) and rejects style arrays, so the pressed state is tracked here
 * and `style` is passed as one flat object.
 */
export function PressableLink({
  href,
  style,
  pressedOpacity = 0.7,
  children,
}: {
  href: Href;
  style: StyleProp<ViewStyle>;
  pressedOpacity?: number;
  children: ReactNode;
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <Link href={href} asChild>
      <Pressable
        style={StyleSheet.flatten([style, pressed && { opacity: pressedOpacity }])}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityRole="button"
      >
        {children}
      </Pressable>
    </Link>
  );
}
