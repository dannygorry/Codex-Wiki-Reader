import type { Stack } from 'expo-router';
import type { ComponentProps } from 'react';
import { fonts, type Palette } from './index';

type StackOptions = NonNullable<ComponentProps<typeof Stack>['screenOptions']>;

export function stackScreenOptions(colors: Palette): Extract<StackOptions, object> {
  return {
    headerStyle: { backgroundColor: colors.background },
    headerTintColor: colors.headerText,
    headerTitleStyle: { fontFamily: fonts.heading },
    headerShadowVisible: false,
    contentStyle: { backgroundColor: colors.background },
    animation: 'slide_from_right',
  };
}
