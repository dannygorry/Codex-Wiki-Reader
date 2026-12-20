import { Image } from 'expo-image';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { fonts, makeStyles, radius } from '../theme';

/** An item's picture on a dark tile, or its first letter when there is no picture or images are off. */
export function Thumb({
  name,
  imageUrl,
  size,
  imagesEnabled = true,
  style,
}: {
  name: string;
  imageUrl: string | null;
  size: number;
  imagesEnabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  return (
    <View style={[styles.thumb, { width: size, height: size }, style]}>
      {imagesEnabled && imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={{ width: size * 0.92, height: size * 0.92 }}
          contentFit="contain"
          cachePolicy="disk"
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Text style={[styles.initial, { fontSize: Math.max(12, size * 0.38) }]}>
          {name.slice(0, 1)}
        </Text>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  thumb: {
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initial: { fontFamily: fonts.headingBold, color: colors.textMuted },
}));
