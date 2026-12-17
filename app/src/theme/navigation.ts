import type { Stack } from 'expo-router';
import type { ComponentProps } from 'react';
import { colors, fonts } from './index';

type StackOptions = NonNullable<ComponentProps<typeof Stack>['screenOptions']>;

export const stackScreenOptions: Extract<StackOptions, object> = {
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.text,
  headerTitleStyle: { fontFamily: fonts.heading },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.background },
  animation: 'slide_from_right',
};
