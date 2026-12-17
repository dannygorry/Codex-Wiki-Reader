export const colors = {
  background: '#0B0E13',
  surface: '#131821',
  surfaceRaised: '#1A202B',
  border: '#252C38',
  text: '#E6EAF0',
  textMuted: '#8A94A6',
  accent: '#5EEAD4',
  accentDim: 'rgba(94, 234, 212, 0.14)',
  danger: '#F87171',
} as const;

export const fonts = {
  heading: 'SpaceGrotesk_600SemiBold',
  headingBold: 'SpaceGrotesk_700Bold',
  body: 'Inter_400Regular',
  bodyItalic: 'Inter_400Regular_Italic',
  bodyMedium: 'Inter_500Medium',
  bodyBold: 'Inter_700Bold',
  bodyBoldItalic: 'Inter_700Bold_Italic',
  mono: 'monospace',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

export const radius = { sm: 6, md: 10, lg: 14 } as const;

/** Text size steps for the article text size control. */
export const TEXT_SCALES = [0.875, 1, 1.125, 1.25, 1.4] as const;

/** Picks the Inter face for a bold/italic combination (Android can't fake bold on custom fonts). */
export function bodyFont(bold: boolean, italic: boolean): string {
  if (bold) return italic ? fonts.bodyBoldItalic : fonts.bodyBold;
  return italic ? fonts.bodyItalic : fonts.body;
}
