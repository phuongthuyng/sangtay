import { colors, radius, spacing, type ThemeColors } from '@sangtay/shared';
import { useColorScheme } from 'react-native';

export { radius, spacing };
export type { ThemeColors };

export function useColors(): ThemeColors {
  return useColorScheme() === 'dark' ? colors.dark : colors.light;
}

export const fonts = {
  regular: 'BeVietnamPro_400Regular',
  medium: 'BeVietnamPro_500Medium',
  semibold: 'BeVietnamPro_600SemiBold',
  bold: 'BeVietnamPro_700Bold',
  extrabold: 'BeVietnamPro_800ExtraBold',
} as const;

/** Thang chữ khớp Figma text styles (mobile) */
export const type = {
  display: { fontFamily: fonts.extrabold, fontSize: 26, lineHeight: 32 },
  h1: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28 },
  h2: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24 },
  h3: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyM: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  smallM: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14 },
  price: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22 },
  priceL: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 30 },
} as const;
export type TypeVariant = keyof typeof type;
